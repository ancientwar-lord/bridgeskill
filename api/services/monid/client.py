"""Async Monid Direct API client with inspect-before-run, polling, idempotency, and cost guards."""

import asyncio
import time
import uuid
from dataclasses import dataclass
from typing import Any

import httpx

from api.config import Settings
from api.logger import get_logger
from api.services.monid.contracts import (
    InspectedContract,
    MonidContractError,
    assert_endpoint_allowlisted,
    estimate_composite_cost_usd,
    parse_inspected_contract,
    validate_and_wrap_input,
)

logger = get_logger("monid_client")

NON_TERMINAL_STATUSES = frozenset({"READY", "RUNNING", "STOPPING"})
TERMINAL_STATUSES = frozenset({"COMPLETED", "FAILED", "BLOCKED", "STOPPED", "TIMED_OUT"})
MAX_OUTPUT_BYTES = 2_500_000


class MonidError(RuntimeError):
    def __init__(self, message: str, code: str = "MONID_UPSTREAM_ERROR", status_code: int = 502) -> None:
        super().__init__(message)
        self.code = code
        self.status_code = status_code


@dataclass(frozen=True)
class MonidRunResult:
    run_id: str | None
    provider: str
    endpoint: str
    contract_version: str
    status: str
    provider_http_status: int | None
    output: Any
    actual_cost_usd: float | None
    cost_known: bool
    duration_ms: float
    credential_source: str | None
    warnings: tuple[str, ...]


def parse_actual_cost_usd(payload: dict[str, Any]) -> tuple[float | None, bool]:
    """Parse actual USD cost strictly from Monid run payload; never guess non-USD or missing cost."""
    cost_obj = payload.get("cost")
    if isinstance(cost_obj, dict) and cost_obj.get("currency") == "USD":
        val = cost_obj.get("value")
        if isinstance(val, (int, float)) and val >= 0:
            return round(float(val), 6), True
    return None, False


class MonidClient:
    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._settings = settings
        self._transport = transport
        self._http: httpx.AsyncClient | None = None
        self._inspect_cache: dict[tuple[str, str], tuple[float, InspectedContract]] = {}

    def _ensure_http(self) -> httpx.AsyncClient:
        if self._http is None or self._http.is_closed:
            api_key = self._settings.monid_api_key.get_secret_value().strip()
            headers = {
                "Content-Type": "application/json",
                "Accept": "application/json",
            }
            if api_key:
                headers["Authorization"] = f"Bearer {api_key}"
            self._http = httpx.AsyncClient(
                base_url=self._settings.monid_base_url,
                headers=headers,
                timeout=self._settings.monid_timeout_sec,
                transport=self._transport,
            )
        return self._http

    async def aclose(self) -> None:
        if self._http is not None and not self._http.is_closed:
            await self._http.aclose()
            self._http = None

    def _require_configured(self, require_caps: bool = False) -> None:
        if not self._settings.has_monid_key:
            raise MonidError(
                "MONID_API_KEY is not configured on the server.",
                code="MONID_NOT_CONFIGURED",
                status_code=503,
            )
        if require_caps and not self._settings.has_monid_cost_caps:
            raise MonidError(
                "Positive Monid per-run and per-refresh USD cost caps must be configured.",
                code="MONID_COST_CAP_NOT_CONFIGURED",
                status_code=503,
            )

    @staticmethod
    def _safe_json(resp: httpx.Response) -> dict[str, Any]:
        if not resp.content:
            return {}
        if len(resp.content) > MAX_OUTPUT_BYTES:
            raise MonidError(
                "Monid response exceeded safe maximum size limit.",
                code="MONID_OUTPUT_TOO_LARGE",
                status_code=502,
            )
        try:
            parsed = resp.json()
        except ValueError as exc:
            raise MonidError(
                "Monid returned malformed or truncated JSON.",
                code="MONID_INVALID_JSON",
                status_code=502,
            ) from exc
        return parsed if isinstance(parsed, dict) else {"output": parsed}

    async def discover(self, query: str, limit: int = 5) -> dict[str, Any]:
        """Current semantic discover endpoint: POST /v1/discover/endpoints with body `q`."""
        self._require_configured(require_caps=False)
        client = self._ensure_http()
        resp = await client.post(
            "/v1/discover/endpoints",
            json={
                "q": query.strip(),
                "limit": max(1, min(limit, 10)),
                "readonly": True,
                "includeUnavailable": False,
            },
        )
        data = self._safe_json(resp)
        if resp.status_code >= 400:
            raise MonidError(
                f"Monid discover failed (HTTP {resp.status_code}).",
                code="MONID_DISCOVER_FAILED",
                status_code=502,
            )
        return data

    async def inspect(
        self, provider: str, endpoint: str, *, force_refresh: bool = False
    ) -> InspectedContract:
        """FREE inspect call validating allowlist and caching contract for 10 minutes."""
        assert_endpoint_allowlisted(provider, endpoint)
        self._require_configured(require_caps=False)

        cache_key = (provider, endpoint)
        now = time.monotonic()
        if not force_refresh and cache_key in self._inspect_cache:
            cached_at, cached_contract = self._inspect_cache[cache_key]
            if now - cached_at < 600:
                return cached_contract

        client = self._ensure_http()
        resp = await client.post(
            "/v1/inspect",
            json={"provider": provider, "endpoint": endpoint},
        )
        data = self._safe_json(resp)
        if resp.status_code >= 400:
            raise MonidError(
                f"Monid inspect failed for {provider} {endpoint} (HTTP {resp.status_code}).",
                code="MONID_INSPECT_FAILED",
                status_code=502,
            )
        contract = parse_inspected_contract(provider, endpoint, data)
        self._inspect_cache[cache_key] = (now, contract)
        return contract

    async def get_run(self, run_id: str) -> dict[str, Any]:
        self._require_configured(require_caps=False)
        client = self._ensure_http()
        resp = await client.get(f"/v1/runs/{run_id}")
        return self._safe_json(resp)

    async def stop_run(self, run_id: str) -> dict[str, Any]:
        """Stop an in-flight run ONLY if latest run detail reports stoppable == True."""
        detail = await self.get_run(run_id)
        if detail.get("stoppable") is not True:
            return {"stopped": False, "reason": "Run is not stoppable.", "status": detail.get("status")}
        client = self._ensure_http()
        resp = await client.post(f"/v1/runs/{run_id}/stop")
        return self._safe_json(resp)

    async def run(
        self,
        provider: str,
        endpoint: str,
        fields: dict[str, Any],
        *,
        expected_extra_pages: int = 0,
        tag: str = "bridgeskill-phase1",
        idempotency_key: str | None = None,
        remaining_refresh_budget_usd: float | None = None,
    ) -> MonidRunResult:
        """
        Inspect-before-run execution with strict contract validation, cost estimation,
        bounded async polling, and platform-fallback guard.
        """
        self._require_configured(require_caps=True)
        contract = await self.inspect(provider, endpoint)
        wrapped_input = validate_and_wrap_input(contract, fields)

        estimated_cost = estimate_composite_cost_usd(contract, expected_extra_pages)
        if estimated_cost is None:
            raise MonidError(
                f"Pricing unknown for {provider} {endpoint}; paid run disabled by default.",
                code="MONID_PRICE_UNKNOWN",
                status_code=503,
            )

        max_run_cap = self._settings.monid_max_cost_per_run_usd
        if estimated_cost > max_run_cap:
            raise MonidError(
                f"Estimated cost (${estimated_cost:.4f}) exceeds per-run cap (${max_run_cap:.4f}).",
                code="MONID_RUN_CAP_EXCEEDED",
                status_code=400,
            )
        if remaining_refresh_budget_usd is not None and estimated_cost > remaining_refresh_budget_usd:
            raise MonidError(
                f"Estimated cost (${estimated_cost:.4f}) exceeds remaining refresh cap (${remaining_refresh_budget_usd:.4f}).",
                code="MONID_REFRESH_CAP_EXCEEDED",
                status_code=400,
            )

        idem_key = idempotency_key or str(uuid.uuid4())
        client = self._ensure_http()
        t0 = time.perf_counter()

        payload = {
            "provider": provider,
            "endpoint": endpoint,
            "input": wrapped_input,
            "maxCost": max_run_cap,
            "tag": tag[:64],
        }

        try:
            resp = await client.post(
                "/v1/run",
                json=payload,
                headers={"Idempotency-Key": idem_key},
            )
        except httpx.TimeoutException as exc:
            raise MonidError(
                f"Monid request timed out for {provider} {endpoint}.",
                code="MONID_TIMEOUT",
                status_code=504,
            ) from exc
        except httpx.HTTPError as exc:
            raise MonidError(
                f"Monid transport error for {provider} {endpoint}.",
                code="MONID_TRANSPORT_ERROR",
                status_code=502,
            ) from exc

        # Parse body even on non-2xx so run status & providerResponse are preserved.
        data = self._safe_json(resp)
        run_id = data.get("runId") or data.get("id")
        status = str(data.get("status") or "")

        if (resp.status_code == 202 or status in NON_TERMINAL_STATUSES) and run_id:
            deadline = time.monotonic() + self._settings.monid_poll_timeout_sec
            while status not in TERMINAL_STATUSES:
                if time.monotonic() >= deadline:
                    raise MonidError(
                        f"Monid async run '{run_id}' timed out while polling.",
                        code="MONID_POLL_TIMEOUT",
                        status_code=504,
                    )
                await asyncio.sleep(self._settings.monid_poll_interval_sec)
                data = await self.get_run(str(run_id))
                status = str(data.get("status") or "")

        duration_ms = round((time.perf_counter() - t0) * 1000, 1)
        provider_resp = data.get("providerResponse") or {}
        provider_http_status = (
            int(provider_resp["httpStatus"])
            if isinstance(provider_resp, dict) and isinstance(provider_resp.get("httpStatus"), int)
            else None
        )
        actual_cost_usd, cost_known = parse_actual_cost_usd(data)
        credential_source = (
            str(data["credentialSource"]) if data.get("credentialSource") is not None else None
        )
        warnings: list[str] = []

        if credential_source == "platform":
            raise MonidError(
                "Monid returned unexpected platform credential fallback; halting paid runs.",
                code="MONID_PLATFORM_FALLBACK_BLOCKED",
                status_code=502,
            )

        if status == "BLOCKED":
            reason = str(data.get("blockedReason") or data.get("reason") or "Blocked by Monid policy.")
            raise MonidError(reason[:200], code="MONID_RUN_BLOCKED", status_code=502)

        if status != "COMPLETED":
            raise MonidError(
                f"Monid run ended with non-completed status '{status or resp.status_code}'.",
                code="MONID_RUN_FAILED",
                status_code=502,
            )

        if provider_http_status is None or not (200 <= provider_http_status < 300):
            raise MonidError(
                f"Upstream provider returned HTTP {provider_http_status} inside COMPLETED run.",
                code="MONID_PROVIDER_ERROR",
                status_code=502,
            )

        output = data.get("output")
        if output is None:
            raise MonidContractError(
                f"Monid run for {provider} {endpoint} completed without an 'output' payload."
            )

        if not cost_known:
            warnings.append("Actual USD cost was not reported by Monid; further paid runs halted.")

        logger.info(
            "Monid run completed | provider=%s | endpoint=%s | duration_ms=%.1f | cost_known=%s | cost_usd=%s",
            provider,
            endpoint,
            duration_ms,
            cost_known,
            actual_cost_usd,
        )

        return MonidRunResult(
            run_id=str(run_id) if run_id else None,
            provider=provider,
            endpoint=endpoint,
            contract_version=contract.contract_version,
            status=status,
            provider_http_status=provider_http_status,
            output=output,
            actual_cost_usd=actual_cost_usd,
            cost_known=cost_known,
            duration_ms=duration_ms,
            credential_source=credential_source,
            warnings=tuple(warnings),
        )


_shared_monid_client: MonidClient | None = None


def get_monid_client(settings: Settings) -> MonidClient:
    global _shared_monid_client
    if _shared_monid_client is None:
        _shared_monid_client = MonidClient(settings)
    return _shared_monid_client


async def close_monid_client() -> None:
    global _shared_monid_client
    if _shared_monid_client is not None:
        await _shared_monid_client.aclose()
        _shared_monid_client = None
