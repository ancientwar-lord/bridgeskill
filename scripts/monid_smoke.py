"""
BridgeSkill Monid Smoke Script (DEFAULT: INSPECT-ONLY — FREE, ZERO PAID RUNS).

Usage:
  Inspect-only (default, FREE):
    python scripts/monid_smoke.py

  Explicit bounded paid probe (requires BOTH --run-paid and --job-source):
    python scripts/monid_smoke.py --run-paid --job-source crawl4ai_linkedin
    python scripts/monid_smoke.py --run-paid --job-source litescrape_google

NEVER prints or logs MONID_API_KEY or raw sensitive provider bodies.
"""

import argparse
import asyncio
import json
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from api.config import load_settings
from api.services.monid.client import MonidClient, MonidError
from api.services.monid.contracts import (
    ALLOWED_MONID_ENDPOINTS,
    JOB_SOURCE_TO_ENDPOINT,
    MonidContractError,
    estimate_composite_cost_usd,
)


async def run_inspect_only(client: MonidClient) -> int:
    print("=== MONID INSPECT-ONLY SMOKE (FREE, 0 PAID RUNS) ===")
    all_ok = True
    for (provider, endpoint) in ALLOWED_MONID_ENDPOINTS:
        try:
            contract = await client.inspect(provider, endpoint, force_refresh=True)
            extra_pages = 3 if (provider, endpoint) == ("crawl4ai", "/linkedin/jobs") else (
                1 if (provider, endpoint) == ("search1api", "/search") else 0
            )
            est = estimate_composite_cost_usd(contract, expected_extra_pages=extra_pages)
            print(
                json.dumps(
                    {
                        "provider": contract.provider,
                        "endpoint": contract.endpoint,
                        "contractVersion": contract.contract_version,
                        "inputContainer": contract.input_container,
                        "requiredFields": sorted(contract.required_fields),
                        "allowedFieldsCount": len(contract.allowed_fields),
                        "health": contract.health_status,
                        "priceType": contract.price_type,
                        "basePriceUsd": contract.base_price_usd,
                        "estimatedProbeCostUsd": est,
                    },
                    indent=2,
                )
            )
        except (MonidError, MonidContractError) as exc:
            all_ok = False
            print(f"ERROR inspecting {provider} {endpoint}: {exc}")
    return 0 if all_ok else 1


async def run_paid_probe(client: MonidClient, job_source: str, role: str, location: str) -> int:
    if job_source not in JOB_SOURCE_TO_ENDPOINT:
        print(f"ERROR: --job-source must be one of {list(JOB_SOURCE_TO_ENDPOINT.keys())}")
        return 2
    provider, endpoint = JOB_SOURCE_TO_ENDPOINT[job_source]  # type: ignore[index]
    print(f"=== EXPLICIT BOUNDED PAID PROBE ({provider} {endpoint}, limit=3) ===")
    contract = await client.inspect(provider, endpoint, force_refresh=True)
    if job_source == "crawl4ai_linkedin":
        fields = {"query": role, "location": location, "limit": 3, "with_description": True}
        extra_pages = 3
    else:
        fields = {"q": f"{role} jobs in {location}", "hl": "en"}
        extra_pages = 0
    filtered = {k: v for k, v in fields.items() if k in contract.allowed_fields}
    res = await client.run(
        provider,
        endpoint,
        filtered,
        expected_extra_pages=extra_pages,
        tag="bridgeskill-smoke-probe",
    )
    out = res.output
    rows = out.get("rows") if isinstance(out, dict) and "rows" in out else (
        out.get("jobs_results") if isinstance(out, dict) and "jobs_results" in out else []
    )
    nonempty_desc = sum(
        1 for r in (rows or []) if isinstance(r, dict) and isinstance(r.get("description"), str) and r["description"].strip()
    )
    print(
        json.dumps(
            {
                "provider": res.provider,
                "endpoint": res.endpoint,
                "status": res.status,
                "providerHttpStatus": res.provider_http_status,
                "durationMs": res.duration_ms,
                "actualCostUsd": res.actual_cost_usd,
                "costKnown": res.cost_known,
                "rowsReturned": len(rows) if isinstance(rows, list) else 0,
                "nonemptyDescriptions": nonempty_desc,
                "outputKeys": list(out.keys()) if isinstance(out, dict) else type(out).__name__,
            },
            indent=2,
        )
    )
    return 0


async def main() -> int:
    parser = argparse.ArgumentParser(description="BridgeSkill Monid Smoke Tool (default inspect-only)")
    parser.add_argument("--run-paid", action="store_true", help="Explicitly enable a single bounded paid probe (limit=3)")
    parser.add_argument("--job-source", choices=list(JOB_SOURCE_TO_ENDPOINT.keys()), default=None)
    parser.add_argument("--role", default="AI Engineer")
    parser.add_argument("--location", default="United States")
    args = parser.parse_args()

    settings = load_settings()
    if not settings.has_monid_key:
        print("MONID_API_KEY is not configured. Skipping live smoke (Not run).")
        return 1

    client = MonidClient(settings)
    try:
        if not args.run_paid:
            return await run_inspect_only(client)
        if not args.job_source:
            print("ERROR: --run-paid requires explicit --job-source (crawl4ai_linkedin or litescrape_google).")
            return 2
        if not settings.has_monid_cost_caps:
            print("ERROR: Positive MONID_MAX_COST_PER_RUN_USD and MONID_MAX_COST_PER_REFRESH_USD required.")
            return 2
        return await run_paid_probe(client, args.job_source, args.role, args.location)
    finally:
        await client.aclose()


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
