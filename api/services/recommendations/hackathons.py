"""Deterministic HackList Markdown parser with strict Hackathon filtering and date/prize sanitization."""

import hashlib
import html
import re
from datetime import datetime, timezone
from typing import Any

from api.services.monid.contracts import HACKLIST_FIXED_URL, MonidContractError
from api.services.recommendations.models import CanonicalHackathon, SourceWarning
from api.services.recommendations.normalizers import sanitize_public_http_url

MAX_CANONICAL_HACKATHONS = 20
HACKLIST_LAYOUT_CHANGED_CODE = "HACKLIST_LAYOUT_CHANGED"

_NON_HACKATHON_TYPES = ("grant", "bounty", "program", "job", "fellowship", "accelerator")
_DATE_RE = re.compile(
    r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2}),\s*(\d{4})\b"
)
_PRIZE_RE = re.compile(r"(\$)\s*([0-9][0-9,]*(?:\.[0-9]+)?)")
_URL_IN_TEXT_RE = re.compile(r"https?://[^\s)\]>\"']+")
_BARE_DOMAIN_RE = re.compile(r"\b([a-z0-9-]+(?:\.[a-z0-9-]+)+(?:/[^\s,.;)]*)?)\b", re.IGNORECASE)
_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _stable_id(prefix: str, *parts: str) -> str:
    joined = "|".join(p.strip().lower() for p in parts if p)
    return f"{prefix}-{hashlib.sha256(joined.encode('utf-8')).hexdigest()[:12]}"


def _sanitize_plain(text: str, max_len: int = 240) -> str:
    un = html.unescape(_HTML_TAG_RE.sub(" ", text))
    return re.sub(r"\s+", " ", un).strip()[:max_len]


def _extract_crawl_markdown(output: Any) -> str:
    if not isinstance(output, dict):
        raise MonidContractError(
            "search1api /crawl output did not match expected dict envelope."
        )
    results = output.get("results")
    if isinstance(results, dict) and isinstance(results.get("content"), str):
        return results["content"]
    if isinstance(output.get("content"), str):
        return output["content"]
    raise MonidContractError(
        "search1api /crawl output missing 'results.content' / 'content' string."
    )


def _parse_explicit_date(text: str) -> tuple[str | None, str | None]:
    m = _DATE_RE.search(text)
    if not m:
        return None, None
    raw = m.group(0)
    try:
        dt = datetime.strptime(raw, "%b %d, %Y").replace(tzinfo=timezone.utc)
        return raw, dt.isoformat().replace("+00:00", "Z")
    except ValueError:
        return raw, None


def _parse_prize(lines: list[str]) -> tuple[str | None, float | None, str | None]:
    for idx, line in enumerate(lines):
        if "total prizes" in line.lower() and idx > 0:
            raw = _sanitize_plain(lines[idx - 1], 160)
            m = _PRIZE_RE.search(raw)
            if m:
                try:
                    return raw, float(m.group(2).replace(",", "")), "USD"
                except ValueError:
                    return raw, None, None
            return raw, None, None
    for line in lines:
        if "$" in line and ("prize" in line.lower() or "cash" in line.lower()):
            raw = _sanitize_plain(line, 160)
            m = _PRIZE_RE.search(raw)
            if m:
                try:
                    return raw, float(m.group(2).replace(",", "")), "USD"
                except ValueError:
                    return raw, None, None
            return raw, None, None
    return None, None, None


def _extract_official_url(block: str) -> str | None:
    for match in _URL_IN_TEXT_RE.finditer(block):
        cand = sanitize_public_http_url(match.group(0).rstrip(".,;:)"))
        if cand and "hacklist.io" not in cand.lower():
            return cand
    # Check explicit "Full details: domain.tld/path" pattern
    m = re.search(r"full details:\s*([^\s,]+)", block, re.IGNORECASE)
    if m:
        raw = m.group(1).strip().rstrip(".,;")
        if not raw.startswith("http"):
            raw = f"https://{raw}"
        cand = sanitize_public_http_url(raw)
        if cand and "hacklist.io" not in cand.lower():
            return cand
    return None


def parse_hacklist_crawl(
    output: Any,
    *,
    fetched_at: str,
    now_utc: datetime | None = None,
) -> tuple[list[CanonicalHackathon], list[SourceWarning]]:
    """
    Parse HackList crawled Markdown into canonical hackathons.
    - Includes ONLY explicit `Hackathon` entries (filters out grants, bounties, programs, jobs).
    - Raises MonidContractError(HACKLIST_LAYOUT_CHANGED) if crawl succeeded with unrecognized layout.
    """
    markdown = _extract_crawl_markdown(output)
    blocks = re.split(r"(?:^|\n)-\s+###\s+", markdown)
    if len(blocks) <= 1:
        raise MonidContractError(
            "HackList page layout was not recognized (no '- ### ' listing blocks found).",
            code=HACKLIST_LAYOUT_CHANGED_CODE,
        )

    now = now_utc or datetime.now(timezone.utc)
    warnings: list[SourceWarning] = []
    hackathons: list[CanonicalHackathon] = []
    seen_keys: set[str] = set()
    skipped_non_hackathon = 0
    skipped_expired = 0

    for raw_block in blocks[1:]:
        lines = [ln.strip() for ln in raw_block.splitlines() if ln.strip()]
        if not lines:
            continue

        raw_title = re.sub(r"Spotlight\s*$", "", lines[0]).strip()
        title = _sanitize_plain(raw_title, 180)
        if not title:
            continue

        # Identify explicit type line (e.g. "HackathonAIFree to enter" or "Hackathon · AI")
        block_lower = "\n".join(lines).lower()
        has_explicit_hackathon_tag = any(
            ln.lower().startswith("hackathon") or "hackathon" in ln.lower().split()
            for ln in lines[1:]
        )
        is_non_hackathon = any(
            any(ln.lower().startswith(t) for t in _NON_HACKATHON_TYPES)
            for ln in lines[1:]
        )
        if not has_explicit_hackathon_tag or is_non_hackathon:
            skipped_non_hackathon += 1
            continue

        # Organizer + raw aggregator Verified badge
        organizer_line = lines[1] if len(lines) > 1 else ""
        aggregator_badge: str | None = None
        if organizer_line.endswith("Verified"):
            aggregator_badge = "HackList Verified"
            organizer = _sanitize_plain(organizer_line[: -len("Verified")], 120)
        else:
            organizer = _sanitize_plain(organizer_line, 120)
        organizer = organizer or "Unknown Organizer"

        # Dates & reliable expiry filtering
        date_raw, end_iso = _parse_explicit_date("\n".join(lines))
        if end_iso:
            end_dt = datetime.fromisoformat(end_iso.replace("Z", "+00:00"))
            # Expire only strictly after the end date's UTC day ends
            if end_dt.date() < now.date():
                skipped_expired += 1
                continue

        # Status normalization (never invent open/upcoming when ambiguous)
        status_raw: str | None = None
        status_norm: str = "unknown"
        for ln in lines:
            low = ln.lower()
            if "ends today" in low or "days left" in low or "months left" in low or "weeks left" in low:
                status_raw = _sanitize_plain(ln, 80)
                status_norm = "open"
                break
            if "starts in" in low or "upcoming" in low:
                status_raw = _sanitize_plain(ln, 80)
                status_norm = "upcoming"
                break

        # Location / online flag
        is_online: bool | None = None
        location_raw: str | None = None
        if any(ln.lower() == "online" for ln in lines):
            is_online = True
            location_raw = "Online"
        elif any(ln.lower() == "in-person" for ln in lines):
            is_online = False
            location_raw = "In-Person"
        elif "hybrid" in block_lower:
            is_online = True
            location_raw = "Hybrid"

        # Themes
        themes: list[str] = []
        for candidate_theme in ("AI", "Web3", "Crypto", "DeFi", "Open Source", "Robotics", "Climate", "Agents"):
            if re.search(rf"\b{re.escape(candidate_theme)}\b", "\n".join(lines), re.IGNORECASE):
                themes.append(candidate_theme)
        if "hackathonai" in block_lower and "AI" not in themes:
            themes.append("AI")

        prize_raw, prize_amount, prize_currency = _parse_prize(lines)
        official_url = _extract_official_url("\n".join(lines))

        dedupe_key = (official_url or f"{title.lower()}|{organizer.lower()}").lower()
        if dedupe_key in seen_keys:
            continue
        seen_keys.add(dedupe_key)

        hackathons.append(
            CanonicalHackathon(
                hackathonId=_stable_id("hack", title, organizer),
                title=title,
                organizer=organizer,
                sourceName="HackList",
                sourceType="aggregator",
                sourceUrl=HACKLIST_FIXED_URL,
                officialUrl=official_url,
                registrationUrl=None,  # Never fabricate registration URL from aggregator summary
                aggregatorBadge=aggregator_badge,
                officiallyVerified=False,
                statusRaw=status_raw,
                statusNormalized=status_norm,  # type: ignore[arg-type]
                locationRaw=location_raw,
                isOnline=is_online,
                dateTextRaw=date_raw,
                endAt=end_iso,
                themes=themes[:6],
                prizeRaw=prize_raw,
                prizeAmount=prize_amount,
                prizeCurrency=prize_currency,
                fetchedAt=fetched_at,
            )
        )
        if len(hackathons) >= MAX_CANONICAL_HACKATHONS:
            break

    if not hackathons:
        raise MonidContractError(
            "HackList crawl returned no recognizable active Hackathon entries.",
            code=HACKLIST_LAYOUT_CHANGED_CODE,
        )

    if skipped_non_hackathon:
        warnings.append(
            SourceWarning(
                warningId=_stable_id("warn", "hacklist-non-hack", str(skipped_non_hackathon)),
                code="NON_HACKATHON_ENTRIES_FILTERED",
                safeMessage=f"Filtered out {skipped_non_hackathon} non-hackathon or unclear listing(s) from HackList.",
            )
        )
    if skipped_expired:
        warnings.append(
            SourceWarning(
                warningId=_stable_id("warn", "hacklist-expired", str(skipped_expired)),
                code="EXPIRED_HACKATHONS_FILTERED",
                safeMessage=f"Filtered out {skipped_expired} expired hackathon(s).",
            )
        )

    return hackathons, warnings
