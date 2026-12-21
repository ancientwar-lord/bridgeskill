"""Bounded Phase 1 recommendation collector (NO Nebius calls, NO automatic source fallback)."""

from datetime import datetime, timedelta, timezone
from typing import Any

from api.config import Settings
from api.services.monid.client import MonidClient, MonidError
from api.services.monid.contracts import (
    HACKLIST_FIXED_URL,
    JOB_SOURCE_TO_ENDPOINT,
    JobSourceId,
    MonidContractError,
)
from api.services.recommendations.cache import RecommendationCache, compute_query_hash
from api.services.recommendations.hackathons import parse_hacklist_crawl
from api.services.recommendations.matching import score_job_against_profile
from api.services.recommendations.models import (
    CanonicalJob,
    CanonicalQuestion,
    CanonicalRecommendationBundle,
    SourceWarning,
)
from api.services.recommendations.normalizers import (
    normalize_crawl4ai_linkedin_jobs,
    normalize_litescrape_google_jobs,
    normalize_reddit_interview_questions,
)
from api.services.recommendations.requirements import (
    compute_skill_demand,
    extract_requirements_from_description,
    normalize_skill_key,
)


def _iso_utc(dt: datetime) -> str:
    return dt.isoformat().replace("+00:00", "Z")


def _tag_question_skills(
    questions: list[CanonicalQuestion], skill_names: list[str]
) -> list[CanonicalQuestion]:
    if not skill_names:
        return questions
    normalized_pairs = [(normalize_skill_key(s), s.lower()) for s in skill_names if s.strip()]
    tagged: list[CanonicalQuestion] = []
    for q in questions:
        hay = f"{q.sourceTitle} {q.text} {q.excerpt}".lower()
        matched: list[str] = []
        for skill_id, raw_lower in normalized_pairs:
            if (raw_lower in hay or skill_id.replace("-", " ") in hay) and skill_id not in matched:
                matched.append(skill_id)
        tagged.append(q.model_copy(update={"matchedSkillIds": matched}))
    return tagged


async def collect_hackathons(
    *,
    client: MonidClient,
    cache: RecommendationCache,
    settings: Settings,
    target_role: str,
    location: str = "",
) -> CanonicalRecommendationBundle:
    """
    Bounded Hackathon refresh: max 1 Monid run on fixed https://hacklist.io/ (enableFallback=False).
    NO arbitrary URLs, NO Nebius calls, NO automatic retries.
    """
    contract = await client.inspect("search1api", "/crawl")
    contract_versions = {"search1api:/crawl": contract.contract_version}
    query_hash = compute_query_hash(
        kind="hackathons",
        target_role=target_role or "developer",
        location=location,
        experience_level="",
        job_source=None,
        enabled_sources=["hacklist"],
        contract_versions=contract_versions,
    )

    async with cache.get_lock(f"hackathons:{query_hash}"):
        now = datetime.now(timezone.utc)
        fetched_at = _iso_utc(now)
        expires_at = _iso_utc(now + timedelta(seconds=settings.monid_cache_ttl_sec))

        run_res = await client.run(
            "search1api",
            "/crawl",
            {"url": HACKLIST_FIXED_URL, "enableFallback": False},
            expected_extra_pages=0,
            tag="bridgeskill-hacklist",
            remaining_refresh_budget_usd=settings.monid_max_cost_per_refresh_usd,
        )

        hackathons, warnings = parse_hacklist_crawl(
            run_res.output, fetched_at=fetched_at, now_utc=now
        )
        for w in run_res.warnings:
            warnings.append(
                SourceWarning(warningId="warn-monid-cost", code="MONID_COST_WARNING", safeMessage=w)
            )

        bundle = CanonicalRecommendationBundle(
            kind="hackathons",
            dataVersion=cache.new_data_version("hackathons"),
            queryHash=query_hash,
            fetchedAt=fetched_at,
            expiresAt=expires_at,
            collectionStatus="complete",
            monidRunCount=1,
            durationMs=run_res.duration_ms,
            actualCostUsd=run_res.actual_cost_usd,
            costKnown=run_res.cost_known,
            hackathons=hackathons,
            warnings=warnings,
            endpointContractVersions=contract_versions,
        )
        cache.put(bundle, settings.monid_cache_ttl_sec)
        return bundle


async def collect_interviews(
    *,
    client: MonidClient,
    cache: RecommendationCache,
    settings: Settings,
    target_role: str,
    focus_skills: list[str],
    experience_level: str = "Unspecified",
) -> CanonicalRecommendationBundle:
    """
    Bounded Reddit Interview Questions refresh (triggered every 2 completed subtasks):
    Max 1 Monid run on `search1api /search` (search_service="reddit", max_results=5, crawl_results=1).
    """
    contract = await client.inspect("search1api", "/search")
    contract_versions = {"search1api:/search": contract.contract_version}
    query_hash = compute_query_hash(
        kind="interviews",
        target_role=target_role,
        location="",
        experience_level=experience_level,
        job_source=None,
        enabled_sources=["reddit_interviews"],
        contract_versions=contract_versions,
    )

    async with cache.get_lock(f"interviews:{query_hash}"):
        now = datetime.now(timezone.utc)
        fetched_at = _iso_utc(now)
        expires_at = _iso_utc(now + timedelta(seconds=settings.monid_cache_ttl_sec))

        top_skills = " ".join(s.strip() for s in focus_skills[:3] if s.strip())
        reddit_query = f"{target_role} interview questions {top_skills}".strip()

        fields: dict[str, Any] = {
            "query": reddit_query,
            "search_service": "reddit",
            "max_results": 5,
            "crawl_results": 1,
            "time_range": "year",
            "language": "en",
        }
        # Only send optional fields supported by current inspect contract
        filtered_fields = {k: v for k, v in fields.items() if k in contract.allowed_fields}

        run_res = await client.run(
            "search1api",
            "/search",
            filtered_fields,
            expected_extra_pages=1,
            tag="bridgeskill-reddit-interviews",
            remaining_refresh_budget_usd=settings.monid_max_cost_per_refresh_usd,
        )

        questions, warnings = normalize_reddit_interview_questions(
            run_res.output, fetched_at=fetched_at
        )
        questions = _tag_question_skills(questions, focus_skills)
        for w in run_res.warnings:
            warnings.append(
                SourceWarning(warningId="warn-monid-cost", code="MONID_COST_WARNING", safeMessage=w)
            )

        bundle = CanonicalRecommendationBundle(
            kind="interviews",
            dataVersion=cache.new_data_version("interviews"),
            queryHash=query_hash,
            fetchedAt=fetched_at,
            expiresAt=expires_at,
            collectionStatus="complete",
            monidRunCount=1,
            durationMs=run_res.duration_ms,
            actualCostUsd=run_res.actual_cost_usd,
            costKnown=run_res.cost_known,
            questions=questions,
            warnings=warnings,
            endpointContractVersions=contract_versions,
        )
        cache.put(bundle, settings.monid_cache_ttl_sec)
        return bundle


async def collect_jobs_and_interviews(
    *,
    client: MonidClient,
    cache: RecommendationCache,
    settings: Settings,
    target_role: str,
    location: str,
    job_source: JobSourceId,
    known_skills: list[str],
    basic_skills: list[str],
    learning_gaps: list[str],
    excluded_skills: list[str],
    experience_level: str = "Unspecified",
    demo_limit: int = 10,
) -> CanonicalRecommendationBundle:
    """
    Bounded Jobs + Skill Demand + Reddit Interview Questions refresh:
    - Max 2 Monid runs: 1 on explicit user-selected `job_source` + 1 on Reddit interview search.
    - NO automatic fallback between `crawl4ai_linkedin` and `litescrape_google`.
    - Halts 2nd run if 1st run reports `costKnown=False` or exhausts refresh budget.
    """
    job_provider, job_endpoint = JOB_SOURCE_TO_ENDPOINT[job_source]
    job_contract = await client.inspect(job_provider, job_endpoint)
    reddit_contract = await client.inspect("search1api", "/search")

    contract_versions = {
        f"{job_provider}:{job_endpoint}": job_contract.contract_version,
        "search1api:/search": reddit_contract.contract_version,
    }
    query_hash = compute_query_hash(
        kind="jobs",
        target_role=target_role,
        location=location,
        experience_level=experience_level,
        job_source=job_source,
        enabled_sources=[job_source, "reddit_interviews"],
        contract_versions=contract_versions,
    )

    async with cache.get_lock(f"jobs:{query_hash}"):
        previous_snapshot = cache.get_previous_snapshot(query_hash)
        prev_demand_map = (
            {item.skillId: item.percentage for item in previous_snapshot.skillDemand}
            if previous_snapshot
            else None
        )
        prev_fetched_at = previous_snapshot.fetchedAt if previous_snapshot else None

        now = datetime.now(timezone.utc)
        fetched_at = _iso_utc(now)
        expires_at = _iso_utc(now + timedelta(seconds=settings.monid_cache_ttl_sec))

        remaining_budget = settings.monid_max_cost_per_refresh_usd
        total_runs = 0
        total_duration_ms = 0.0
        total_cost: float | None = 0.0
        cost_known = True

        jobs: list[CanonicalJob] = []
        questions: list[CanonicalQuestion] = []
        warnings: list[SourceWarning] = []
        jobs_ok = False
        reddit_ok = False

        # Run 1: Explicit user-selected job adapter (NO automatic fallback to the other job adapter)
        bounded_limit = max(1, min(demo_limit, 10))
        try:
            if job_source == "crawl4ai_linkedin":
                job_fields: dict[str, Any] = {
                    "query": target_role,
                    "location": location,
                    "limit": bounded_limit,
                    "with_description": True,
                }
                filtered_job_fields = {
                    k: v for k, v in job_fields.items() if k in job_contract.allowed_fields
                }
                extra_pages = bounded_limit if filtered_job_fields.get("with_description") else 0
            else:
                job_fields = {
                    "q": f"{target_role} jobs in {location}".strip(),
                    "hl": "en",
                }
                filtered_job_fields = {
                    k: v for k, v in job_fields.items() if k in job_contract.allowed_fields
                }
                extra_pages = 0

            job_run = await client.run(
                job_provider,
                job_endpoint,
                filtered_job_fields,
                expected_extra_pages=extra_pages,
                tag=f"bridgeskill-{job_source}",
                remaining_refresh_budget_usd=remaining_budget,
            )
            total_runs += 1
            total_duration_ms += job_run.duration_ms
            if job_run.cost_known and job_run.actual_cost_usd is not None:
                total_cost = round((total_cost or 0.0) + job_run.actual_cost_usd, 6)
                remaining_budget = max(0.0, remaining_budget - job_run.actual_cost_usd)
            else:
                cost_known = False
                total_cost = None

            if job_source == "crawl4ai_linkedin":
                raw_jobs, j_warns = normalize_crawl4ai_linkedin_jobs(
                    job_run.output, target_role=target_role, fetched_at=fetched_at
                )
            else:
                raw_jobs, j_warns = normalize_litescrape_google_jobs(
                    job_run.output, target_role=target_role, fetched_at=fetched_at
                )

            # Extract deterministic requirements and compute match score per job
            enriched_jobs: list[CanonicalJob] = []
            for j in raw_jobs:
                reqs = extract_requirements_from_description(j.jobId, j.description)
                j_with_reqs = j.model_copy(update={"requirements": reqs})
                enriched_jobs.append(
                    score_job_against_profile(
                        j_with_reqs,
                        known_skills=known_skills,
                        basic_skills=basic_skills,
                        excluded_skills=excluded_skills,
                    )
                )
            jobs = enriched_jobs
            warnings.extend(j_warns)
            jobs_ok = True
        except (MonidError, MonidContractError) as exc:
            warnings.append(
                SourceWarning(
                    warningId="warn-jobs-source-failed",
                    code=getattr(exc, "code", "JOBS_SOURCE_FAILED"),
                    safeMessage=str(exc),
                )
            )

        # Run 2: Reddit Interview Questions (only if cost is known & run budget permits)
        if not cost_known:
            warnings.append(
                SourceWarning(
                    warningId="warn-cost-unknown-halt",
                    code="COST_UNKNOWN_HALTED_NEXT_RUN",
                    safeMessage="Halted Reddit interview search because previous Monid run cost was unknown.",
                )
            )
        elif total_runs < settings.monid_jobs_max_runs:
            try:
                focus = [s for s in (*learning_gaps, *basic_skills, *known_skills) if s.strip()][:3]
                reddit_fields: dict[str, Any] = {
                    "query": f"{target_role} interview questions {' '.join(focus)}".strip(),
                    "search_service": "reddit",
                    "max_results": 5,
                    "crawl_results": 1,
                    "time_range": "year",
                    "language": "en",
                }
                filtered_reddit = {
                    k: v for k, v in reddit_fields.items() if k in reddit_contract.allowed_fields
                }
                reddit_run = await client.run(
                    "search1api",
                    "/search",
                    filtered_reddit,
                    expected_extra_pages=1,
                    tag="bridgeskill-reddit-interviews",
                    remaining_refresh_budget_usd=remaining_budget,
                )
                total_runs += 1
                total_duration_ms += reddit_run.duration_ms
                if reddit_run.cost_known and reddit_run.actual_cost_usd is not None and cost_known:
                    total_cost = round((total_cost or 0.0) + reddit_run.actual_cost_usd, 6)
                else:
                    cost_known = False
                    total_cost = None

                raw_qs, r_warns = normalize_reddit_interview_questions(
                    reddit_run.output, fetched_at=fetched_at
                )
                questions = _tag_question_skills(
                    raw_qs, [*known_skills, *basic_skills, *learning_gaps]
                )
                warnings.extend(r_warns)
                reddit_ok = True
            except (MonidError, MonidContractError) as exc:
                warnings.append(
                    SourceWarning(
                        warningId="warn-reddit-source-failed",
                        code=getattr(exc, "code", "REDDIT_SOURCE_FAILED"),
                        safeMessage=str(exc),
                    )
                )

        if not jobs_ok and not reddit_ok:
            raise MonidError(
                "All selected recommendation sources failed; no cache entry was created.",
                code="ALL_SOURCES_FAILED",
                status_code=502,
            )

        skill_demand, sample_size = compute_skill_demand(
            jobs,
            known_skills=known_skills,
            basic_skills=basic_skills,
            learning_gaps=learning_gaps,
            previous_demand=prev_demand_map,
            previous_fetched_at=prev_fetched_at,
        )

        bundle = CanonicalRecommendationBundle(
            kind="jobs",
            dataVersion=cache.new_data_version("jobs"),
            queryHash=query_hash,
            jobSource=job_source,
            fetchedAt=fetched_at,
            expiresAt=expires_at,
            collectionStatus="complete" if (jobs_ok and reddit_ok) else "partial",
            monidRunCount=total_runs,
            durationMs=round(total_duration_ms, 1),
            actualCostUsd=total_cost,
            costKnown=cost_known,
            sampleSizeDescriptions=sample_size,
            jobs=jobs,
            skillDemand=skill_demand,
            questions=questions,
            warnings=warnings,
            endpointContractVersions=contract_versions,
        )
        cache.put(bundle, settings.monid_cache_ttl_sec)
        return bundle
