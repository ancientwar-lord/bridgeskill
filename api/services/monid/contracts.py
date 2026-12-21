"""Phase 1 Monid allowlist and inspect-before-run contract validation."""

from dataclasses import dataclass
from typing import Any, Literal

JobSourceId = Literal["crawl4ai_linkedin", "litescrape_google"]

# Strict Phase 1 server-side allowlist — NO other endpoints allowed.
ALLOWED_MONID_ENDPOINTS: dict[tuple[str, str], str] = {
    ("crawl4ai", "/linkedin/jobs"): "crawl4ai-linkedin-jobs-v1",
    ("litescrape", "/google/jobs"): "litescrape-google-jobs-v1",
    ("search1api", "/crawl"): "search1api-crawl-v1",
    ("search1api", "/search"): "search1api-search-v1",
}

JOB_SOURCE_TO_ENDPOINT: dict[JobSourceId, tuple[str, str]] = {
    "crawl4ai_linkedin": ("crawl4ai", "/linkedin/jobs"),
    "litescrape_google": ("litescrape", "/google/jobs"),
}

HACKLIST_FIXED_URL = "https://hacklist.io/"
MONID_CONTRACT_CHANGED_CODE = "MONID_CONTRACT_CHANGED"


class MonidContractError(RuntimeError):
    def __init__(self, message: str, code: str = MONID_CONTRACT_CHANGED_CODE) -> None:
        super().__init__(message)
        self.code = code


@dataclass(frozen=True)
class InspectedContract:
    provider: str
    endpoint: str
    contract_version: str
    input_container: Literal["body", "queryParams"]
    allowed_fields: frozenset[str]
    required_fields: frozenset[str]
    base_price_usd: float | None
    per_page_price_usd: float | None
    price_type: str
    health_status: str
    notes: tuple[str, ...]


def assert_endpoint_allowlisted(provider: str, endpoint: str) -> str:
    key = (provider.strip(), endpoint.strip())
    if key not in ALLOWED_MONID_ENDPOINTS:
        raise MonidContractError(
            f"Endpoint '{provider} {endpoint}' is outside the Phase 1 allowlist.",
            code="MONID_ENDPOINT_NOT_ALLOWED",
        )
    return ALLOWED_MONID_ENDPOINTS[key]


def parse_inspected_contract(
    provider: str, endpoint: str, inspect_payload: dict[str, Any]
) -> InspectedContract:
    contract_version = assert_endpoint_allowlisted(provider, endpoint)
    if not isinstance(inspect_payload, dict):
        raise MonidContractError(f"Invalid inspect payload for {provider} {endpoint}.")

    inp = inspect_payload.get("input")
    if not isinstance(inp, dict):
        raise MonidContractError(f"Missing 'input' schema for {provider} {endpoint}.")

    if isinstance(inp.get("body"), dict):
        container: Literal["body", "queryParams"] = "body"
        schema_obj = inp["body"]
    elif isinstance(inp.get("queryParams"), dict):
        container = "queryParams"
        schema_obj = inp["queryParams"]
    else:
        raise MonidContractError(
            f"Unsupported input container in inspect schema for {provider} {endpoint}."
        )

    props = schema_obj.get("properties")
    if not isinstance(props, dict) or not props:
        raise MonidContractError(f"Missing input properties for {provider} {endpoint}.")

    allowed_fields = frozenset(str(k) for k in props.keys())
    required_raw = schema_obj.get("required") or []
    required_fields = frozenset(str(k) for k in required_raw if isinstance(k, str))

    price = inspect_payload.get("price") or {}
    price_type = str(price.get("type") or "UNKNOWN")
    base_price_usd: float | None = None
    per_page_price_usd: float | None = None

    amount = price.get("amount")
    if isinstance(amount, dict) and amount.get("currency") == "USD":
        val = amount.get("value")
        if isinstance(val, (int, float)) and val >= 0:
            base_price_usd = float(val)

    tiers = price.get("tiers")
    if isinstance(tiers, list):
        for tier in tiers:
            if not isinstance(tier, dict):
                continue
            t_price = tier.get("price") or {}
            t_amt = t_price.get("amount") or {}
            if isinstance(t_amt, dict) and t_amt.get("currency") == "USD":
                t_val = t_amt.get("value")
                if isinstance(t_val, (int, float)) and t_val >= 0:
                    per_page_price_usd = float(t_val)
                    break

    metrics = inspect_payload.get("metrics") or {}
    health_status = str(metrics.get("status") or "unknown")
    raw_notes = inspect_payload.get("notes") or []
    notes = tuple(str(n) for n in raw_notes if isinstance(n, str))

    return InspectedContract(
        provider=provider,
        endpoint=endpoint,
        contract_version=contract_version,
        input_container=container,
        allowed_fields=allowed_fields,
        required_fields=required_fields,
        base_price_usd=base_price_usd,
        per_page_price_usd=per_page_price_usd,
        price_type=price_type,
        health_status=health_status,
        notes=notes,
    )


def validate_and_wrap_input(
    contract: InspectedContract, fields: dict[str, Any]
) -> dict[str, Any]:
    """Validate proposed fields strictly against inspected schema; fail closed on mismatch."""
    unknown = set(fields.keys()) - contract.allowed_fields
    if unknown:
        raise MonidContractError(
            f"Unsupported input fields for {contract.provider} {contract.endpoint}: {sorted(unknown)}"
        )
    missing = contract.required_fields - set(fields.keys())
    if missing:
        raise MonidContractError(
            f"Missing required input fields for {contract.provider} {contract.endpoint}: {sorted(missing)}"
        )
    return {contract.input_container: fields}


def estimate_composite_cost_usd(
    contract: InspectedContract, expected_extra_pages: int = 0
) -> float | None:
    """
    Estimate upper-bound USD cost before running.
    Returns None when pricing is unknown (which blocks paid execution by default).
    """
    if contract.base_price_usd is None:
        return None
    extra_pages = max(0, expected_extra_pages)
    if extra_pages == 0:
        return round(contract.base_price_usd, 6)
    if contract.per_page_price_usd is not None:
        return round(contract.base_price_usd + extra_pages * contract.per_page_price_usd, 6)
    # Composite operation (e.g. crawl4ai with_description=true) where per-page tier is not separate:
    # conservatively estimate base * (1 + extra_pages) instead of flat-extrapolating $0.00013!
    return round(contract.base_price_usd * (1 + extra_pages), 6)
