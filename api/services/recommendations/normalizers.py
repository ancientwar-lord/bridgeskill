"""Strict URL validation and versioned normalizers for Crawl4AI, Litescrape, and Reddit."""

import hashlib
import ipaddress
import re
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from api.services.monid.contracts import MonidContractError
from api.services.recommendations.models import CanonicalJob, CanonicalQuestion, SourceWarning

TRACKING_QUERY_PARAMS = frozenset(
    {
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
        "ref",
        "trk",
        "trackingid",
        "refid",
        "fbclid",
        "gclid",
    }
)

BLOCKED_HOSTS = frozenset({"localhost", "127.0.0.1", "0.0.0.0", "::1"})
REDDIT_ALLOWED_HOSTS = frozenset({"reddit.com", "www.reddit.com", "old.reddit.com"})

MAX_CANONICAL_JOBS = 20
MAX_CANONICAL_QUESTIONS = 30


def sanitize_public_http_url(raw_url: Any) -> str | None:
    """Validate public HTTP(S) URL, block credentials/private hosts, strip tracking params."""
    if not isinstance(raw_url, str):
        return None
    cleaned = raw_url.strip()
    if not cleaned or len(cleaned) > 2048:
        return None
    try:
        parsed = urlparse(cleaned)
    except ValueError:
        return None
    if parsed.scheme not in {"http", "https"}:
        return None
    if parsed.username or parsed.password:
        return None
    host = (parsed.hostname or "").lower().strip()
    if not host or host in BLOCKED_HOSTS or host.endswith(".local") or host.endswith(".internal"):
        return None
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return None
    except ValueError:
        if "." not in host:
            return None

    filtered_query = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if k.lower() not in TRACKING_QUERY_PARAMS
    ]
    normalized = urlunparse(
        (
            parsed.scheme,
            parsed.netloc,
            parsed.path,
            parsed.params,
            urlencode(filtered_query),
            "",
        )
    )
    return normalized


def _stable_id(prefix: str, *parts: str) -> str:
    joined = "|".join(p.strip().lower() for p in parts if p)
    digest = hashlib.sha256(joined.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def _clean_text(value: Any, max_len: int = 300) -> str:
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", value).strip()[:max_len]


def _parse_int(value: Any) -> int | None:
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    if isinstance(value, str):
        m = re.search(r"\d+", value.replace(",", ""))
        if m:
            return int(m.group(0))
    return None


def _dedupe_jobs(jobs: list[CanonicalJob]) -> list[CanonicalJob]:
    seen_ids: set[str] = set()
    seen_urls: set[str] = set()
    seen_tc: set[tuple[str, str]] = set()
    out: list[CanonicalJob] = []
    for job in jobs:
        tc_key = (job.title.lower(), job.company.lower())
        if job.jobId in seen_ids or job.sourceUrl in seen_urls or tc_key in seen_tc:
            continue
        seen_ids.add(job.jobId)
        seen_urls.add(job.sourceUrl)
        seen_tc.add(tc_key)
        out.append(job)
        if len(out) >= MAX_CANONICAL_JOBS:
            break
    return out


def normalize_crawl4ai_linkedin_jobs(
    output: Any, *, target_role: str, fetched_at: str
) -> tuple[list[CanonicalJob], list[SourceWarning]]:
    """Strict adapter for observed Monid `crawl4ai /linkedin/jobs` envelope (`output["rows"]`)."""
    if not isinstance(output, dict) or not isinstance(output.get("rows"), list):
        raise MonidContractError(
            "crawl4ai /linkedin/jobs output did not match expected dict with 'rows' list."
        )

    warnings: list[SourceWarning] = []
    jobs: list[CanonicalJob] = []
    skipped = 0

    for row in output["rows"]:
        if not isinstance(row, dict):
            skipped += 1
            continue
        title = _clean_text(row.get("title"), 200)
        company = _clean_text(row.get("company"), 160)
        source_url = sanitize_public_http_url(row.get("url"))
        if not title or not company or not source_url:
            skipped += 1
            continue

        raw_desc = row.get("description")
        desc = raw_desc.strip() if isinstance(raw_desc, str) and raw_desc.strip() else None
        raw_job_id = _clean_text(row.get("job_id"), 80)
        job_id = raw_job_id or _stable_id("job-li", title, company, source_url)

        jobs.append(
            CanonicalJob(
                jobId=job_id,
                title=title,
                company=company,
                role=target_role,
                location=_clean_text(row.get("location"), 140) or "Unspecified",
                sourceType="crawl4ai_linkedin",
                sourceName="LinkedIn (via Crawl4AI)",
                sourceUrl=source_url,
                applyUrl=None,  # LinkedIn view URL is a source URL, not an explicit direct apply URL
                description=desc,
                descriptionStatus="available" if desc else "unavailable",
                salary=_clean_text(row.get("salary"), 120) or None,
                seniority=_clean_text(row.get("seniority"), 80) or None,
                employmentType=_clean_text(row.get("employment_type"), 80) or None,
                postedAt=_clean_text(row.get("posted_on") or row.get("posted"), 80) or None,
                applicantsCount=_parse_int(row.get("applicants_count") or row.get("applicants")),
                fetchedAt=fetched_at,
            )
        )

    if skipped:
        warnings.append(
            SourceWarning(
                warningId=_stable_id("warn", "crawl4ai-skipped", str(skipped)),
                code="PARTIAL_ROWS_SKIPPED",
                safeMessage=f"Skipped {skipped} incomplete LinkedIn job row(s).",
            )
        )

    return _dedupe_jobs(jobs), warnings


def normalize_litescrape_google_jobs(
    output: Any, *, target_role: str, fetched_at: str
) -> tuple[list[CanonicalJob], list[SourceWarning]]:
    """Strict adapter for `litescrape /google/jobs` envelope (`output["jobs_results"]`)."""
    if not isinstance(output, dict) or not isinstance(output.get("jobs_results"), list):
        raise MonidContractError(
            "litescrape /google/jobs output did not match expected dict with 'jobs_results' list."
        )

    warnings: list[SourceWarning] = []
    jobs: list[CanonicalJob] = []
    skipped = 0

    for item in output["jobs_results"]:
        if not isinstance(item, dict):
            skipped += 1
            continue
        title = _clean_text(item.get("title"), 200)
        company = _clean_text(item.get("company_name") or item.get("company"), 160)
        if not title or not company:
            skipped += 1
            continue

        apply_url: str | None = None
        apply_options = item.get("apply_options")
        if isinstance(apply_options, list):
            for opt in apply_options:
                if isinstance(opt, dict):
                    cand = sanitize_public_http_url(opt.get("link"))
                    if cand:
                        apply_url = cand
                        break

        source_url = (
            sanitize_public_http_url(item.get("share_link"))
            or sanitize_public_http_url(item.get("link"))
            or apply_url
        )
        if not source_url:
            skipped += 1
            continue

        raw_desc = item.get("description")
        desc = raw_desc.strip() if isinstance(raw_desc, str) and raw_desc.strip() else None
        ext = item.get("detected_extensions") if isinstance(item.get("detected_extensions"), dict) else {}
        raw_job_id = _clean_text(item.get("job_id"), 80)
        job_id = raw_job_id or _stable_id("job-gg", title, company, source_url)

        jobs.append(
            CanonicalJob(
                jobId=job_id,
                title=title,
                company=company,
                role=target_role,
                location=_clean_text(item.get("location"), 140) or "Unspecified",
                sourceType="litescrape_google",
                sourceName=_clean_text(item.get("via"), 80) or "Google Jobs (via Litescrape)",
                sourceUrl=source_url,
                applyUrl=apply_url,
                description=desc,
                descriptionStatus="available" if desc else "unavailable",
                salary=_clean_text(ext.get("salary"), 120) or None,
                employmentType=_clean_text(ext.get("schedule_type"), 80) or None,
                postedAt=_clean_text(ext.get("posted_at"), 80) or None,
                fetchedAt=fetched_at,
            )
        )

    if skipped:
        warnings.append(
            SourceWarning(
                warningId=_stable_id("warn", "litescrape-skipped", str(skipped)),
                code="PARTIAL_ROWS_SKIPPED",
                safeMessage=f"Skipped {skipped} incomplete Google Jobs row(s).",
            )
        )

    return _dedupe_jobs(jobs), warnings


_QUESTION_SENTENCE_RE = re.compile(r"[^.!?\n]{18,260}\?")
_INTERVIEW_PROMPT_RE = re.compile(
    r"(?:^|\n)\s*(?:[-*]|\d+[.)])?\s*((?:Design|Explain|Compare|Implement|How would you|Walk me through|What happens when)[^.\n]{16,240}[.?])",
    re.IGNORECASE,
)


_REDDIT_NOISE_RE = re.compile(
    r"(\[u/|/user/|\]\(/u/|\]\(/r/|\]\(https?://|\bu/[A-Za-z0-9_-]+|"
    r"\b(?:any update|heard back|did you get|can you dm|dm me|pm me|send me a dm|"
    r"what was your tc|referral|mind sharing|got an offer|did you hear back)\b|"
    r"^(?:hey|hi|hello|yo)\b)",
    re.IGNORECASE,
)


def _extract_verbatim_questions(source_text: str) -> list[str]:
    """
    Extract verbatim bounded question substrings strictly present in `source_text`.
    Filters out Reddit user mentions (`[u/...](/user/...)`), markdown links, and meta-chatter.
    Never invents or rewrites questions.
    """
    candidates: list[str] = []
    for match in _QUESTION_SENTENCE_RE.finditer(source_text):
        q = match.group(0).strip()
        if q.startswith("http") or "reddit.com" in q.lower():
            continue
        if _REDDIT_NOISE_RE.search(q):
            continue
        if len(q) >= 20 and q in source_text:
            candidates.append(q)

    for match in _INTERVIEW_PROMPT_RE.finditer(source_text):
        q = match.group(1).strip()
        if _REDDIT_NOISE_RE.search(q):
            continue
        if len(q) >= 24 and q in source_text:
            candidates.append(q)

    deduped: list[str] = []
    seen: set[str] = set()
    for q in candidates:
        key = q.lower()
        if key not in seen:
            seen.add(key)
            deduped.append(q)
        if len(deduped) >= 5:
            break
    return deduped


def normalize_reddit_interview_questions(
    output: Any, *, fetched_at: str
) -> tuple[list[CanonicalQuestion], list[SourceWarning]]:
    """Strict adapter for `search1api /search` (search_service='reddit') returning verbatim excerpts."""
    if not isinstance(output, dict) or not isinstance(output.get("results"), list):
        raise MonidContractError(
            "search1api /search output did not match expected dict with 'results' list."
        )

    warnings: list[SourceWarning] = []
    questions: list[CanonicalQuestion] = []
    seen_texts: set[str] = set()
    skipped_no_question = 0

    for item in output["results"]:
        if not isinstance(item, dict):
            continue
        link = sanitize_public_http_url(item.get("link"))
        if not link:
            continue
        host = (urlparse(link).hostname or "").lower()
        if host not in REDDIT_ALLOWED_HOSTS:
            continue

        title = _clean_text(item.get("title"), 220)
        raw_content = item.get("content") if isinstance(item.get("content"), str) else ""
        raw_snippet = item.get("snippet") if isinstance(item.get("snippet"), str) else ""
        corpus = raw_content if raw_content.strip() else raw_snippet
        if not corpus.strip():
            skipped_no_question += 1
            continue

        extracted = _extract_verbatim_questions(corpus)
        if not extracted:
            skipped_no_question += 1
            continue

        for q_text in extracted:
            q_key = q_text.lower()
            if q_key in seen_texts:
                continue
            seen_texts.add(q_key)
            idx = corpus.find(q_text)
            excerpt_start = max(0, idx - 80) if idx >= 0 else 0
            excerpt_end = min(len(corpus), (idx + len(q_text) + 120) if idx >= 0 else 240)
            excerpt = corpus[excerpt_start:excerpt_end].strip()

            questions.append(
                CanonicalQuestion(
                    questionId=_stable_id("q-reddit", link, q_text),
                    text=q_text,
                    sourceType="reddit",
                    sourceName="Reddit",
                    sourceUrl=link,
                    sourceTitle=title or "Reddit Discussion",
                    excerpt=excerpt,
                    extractionMethod="verbatim-question-sentence",
                    fetchedAt=fetched_at,
                    communityReported=True,
                    disclaimer="Community-reported, may be stale or unofficial",
                )
            )
            if len(questions) >= MAX_CANONICAL_QUESTIONS:
                break
        if len(questions) >= MAX_CANONICAL_QUESTIONS:
            break

    if skipped_no_question:
        warnings.append(
            SourceWarning(
                warningId=_stable_id("warn", "reddit-no-question", str(skipped_no_question)),
                code="REDDIT_POSTS_WITHOUT_CLEAR_QUESTIONS",
                safeMessage=(
                    f"Skipped {skipped_no_question} Reddit result(s) without clear verbatim interview questions."
                ),
            )
        )

    return questions, warnings
