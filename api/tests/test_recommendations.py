"""
Phase 1 Fast Monid Recommendations — Backend Unit & Route Tests (100% mocked, zero paid runs).
Covers: Monid client, allowlist & contracts, Crawl4AI & Litescrape normalizers, HackList parser,
Reddit verbatim extractor, requirements & matching, cache, and FastAPI routes.
"""

import asyncio
import json
import unittest
from datetime import datetime, timezone

import httpx
from fastapi.testclient import TestClient
from pydantic import SecretStr

from api.config import Settings
from api.index import app
from api.services.monid.client import MonidClient, MonidError
from api.services.monid.contracts import (
    MONID_CONTRACT_CHANGED_CODE,
    MonidContractError,
    assert_endpoint_allowlisted,
)
from api.services.recommendations.cache import RecommendationCache
from api.services.recommendations.collector import collect_jobs_and_interviews
from api.services.recommendations.hackathons import (
    HACKLIST_LAYOUT_CHANGED_CODE,
    parse_hacklist_crawl,
)
from api.services.recommendations.matching import score_job_against_profile
from api.services.recommendations.normalizers import (
    normalize_crawl4ai_linkedin_jobs,
    normalize_litescrape_google_jobs,
    normalize_reddit_interview_questions,
)
from api.services.recommendations.requirements import (
    compute_skill_demand,
    extract_requirements_from_description,
)


def _make_settings() -> Settings:
    return Settings(
        monid_api_key=SecretStr("monid_test_key_do_not_leak"),
        monid_max_cost_per_run_usd=0.05,
        monid_max_cost_per_refresh_usd=0.10,
        monid_poll_interval_sec=1.0,
        monid_poll_timeout_sec=5.0,
    )


class TestMonidContractsAndClient(unittest.TestCase):
    def test_allowlist_blocks_unknown_endpoints(self) -> None:
        self.assertEqual(
            assert_endpoint_allowlisted("crawl4ai", "/linkedin/jobs"),
            "crawl4ai-linkedin-jobs-v1",
        )
        with self.assertRaises(MonidContractError):
            assert_endpoint_allowlisted("apify", "/harvestapi/linkedin-job-search")

    def test_completed_with_provider_non_2xx_fails_and_platform_fallback_blocked(self) -> None:
        def handler(request: httpx.Request) -> httpx.Response:
            if request.url.path == "/v1/inspect":
                return httpx.Response(
                    200,
                    json={
                        "input": {
                            "body": {
                                "properties": {"url": {"type": "string"}, "enableFallback": {"type": "boolean"}},
                                "required": ["url"],
                            }
                        },
                        "price": {"type": "PER_CALL", "amount": {"value": 0.001, "currency": "USD"}},
                        "metrics": {"status": "healthy"},
                    },
                )
            if request.url.path == "/v1/run":
                return httpx.Response(
                    200,
                    json={
                        "runId": "run-1",
                        "status": "COMPLETED",
                        "providerResponse": {"httpStatus": 500},
                        "cost": {"value": 0.001, "currency": "USD"},
                        "output": {"results": {"content": "err"}},
                    },
                )
            return httpx.Response(404)

        client = MonidClient(_make_settings(), transport=httpx.MockTransport(handler))
        with self.assertRaises(MonidError) as ctx:
            asyncio.run(
                client.run("search1api", "/crawl", {"url": "https://hacklist.io/", "enableFallback": False})
            )
        self.assertEqual(ctx.exception.code, "MONID_PROVIDER_ERROR")
        asyncio.run(client.aclose())

    def test_unknown_cost_halts_second_run_and_no_auto_fallback(self) -> None:
        run_calls: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            body = json.loads(request.content.decode("utf-8")) if request.content else {}
            if request.url.path == "/v1/inspect":
                if body.get("provider") == "crawl4ai":
                    return httpx.Response(
                        200,
                        json={
                            "input": {
                                "body": {
                                    "properties": {
                                        "query": {"type": "string"},
                                        "location": {"type": "string"},
                                        "limit": {"type": "integer"},
                                        "with_description": {"type": "boolean"},
                                    },
                                    "required": ["query"],
                                }
                            },
                            "price": {"type": "PER_CALL", "amount": {"value": 0.00013, "currency": "USD"}},
                            "metrics": {"status": "healthy"},
                        },
                    )
                return httpx.Response(
                    200,
                    json={
                        "input": {
                            "body": {
                                "properties": {
                                    "query": {"type": "string"},
                                    "search_service": {"type": "string"},
                                    "max_results": {"type": "integer"},
                                    "crawl_results": {"type": "integer"},
                                },
                                "required": ["query"],
                            }
                        },
                        "price": {"type": "PER_CALL", "amount": {"value": 0.001, "currency": "USD"}},
                        "metrics": {"status": "healthy"},
                    },
                )
            if request.url.path == "/v1/run":
                run_calls.append(f"{body['provider']}:{body['endpoint']}")
                return httpx.Response(
                    200,
                    json={
                        "runId": "run-unknown-cost",
                        "status": "COMPLETED",
                        "providerResponse": {"httpStatus": 200},
                        # Deliberately omit cost so costKnown=False
                        "output": {
                            "rows": [
                                {
                                    "job_id": "li-1",
                                    "title": "AI Engineer",
                                    "company": "Acme AI",
                                    "location": "Remote",
                                    "url": "https://www.linkedin.com/jobs/view/123",
                                    "description": "Build Python, FastAPI, and RAG pipelines with Docker.",
                                }
                            ]
                        },
                    },
                )
            return httpx.Response(404)

        client = MonidClient(_make_settings(), transport=httpx.MockTransport(handler))
        cache = RecommendationCache()
        bundle = asyncio.run(
            collect_jobs_and_interviews(
                client=client,
                cache=cache,
                settings=_make_settings(),
                target_role="AI Engineer",
                location="United States",
                job_source="crawl4ai_linkedin",
                known_skills=["Python"],
                basic_skills=["Docker"],
                learning_gaps=["RAG"],
                excluded_skills=[],
                demo_limit=3,
            )
        )
        asyncio.run(client.aclose())
        self.assertEqual(run_calls, ["crawl4ai:/linkedin/jobs"])
        self.assertFalse(bundle.costKnown)
        self.assertEqual(bundle.collectionStatus, "partial")
        self.assertEqual(len(bundle.jobs), 1)
        self.assertEqual(bundle.jobs[0].descriptionStatus, "available")


class TestNormalizersHackListAndMatching(unittest.TestCase):
    def test_crawl4ai_and_litescrape_normalizers(self) -> None:
        # Crawl4AI fixture (official/sanitized shape)
        jobs, _ = normalize_crawl4ai_linkedin_jobs(
            {
                "rows": [
                    {
                        "job_id": "j1",
                        "title": "AI Engineer",
                        "company": "Acme",
                        "location": "Remote",
                        "url": "https://www.linkedin.com/jobs/view/1?utm_source=test",
                        "description": "Strong Python and PyTorch required.",
                    },
                    {
                        "job_id": "j2",
                        "title": "ML Engineer",
                        "company": "Beta",
                        "location": "NYC",
                        "url": "https://www.linkedin.com/jobs/view/2",
                        "description": None,
                    },
                ]
            },
            target_role="AI Engineer",
            fetched_at="2026-12-21T00:00:00Z",
        )
        self.assertEqual(len(jobs), 2)
        self.assertEqual(jobs[0].descriptionStatus, "available")
        self.assertNotIn("utm_source", jobs[0].sourceUrl)
        self.assertEqual(jobs[1].descriptionStatus, "unavailable")

        # Litescrape fixture
        g_jobs, _ = normalize_litescrape_google_jobs(
            {
                "jobs_results": [
                    {
                        "job_id": "g1",
                        "title": "Backend Engineer",
                        "company_name": "Stripe",
                        "location": "San Francisco",
                        "share_link": "https://www.google.com/search?q=job1",
                        "apply_options": [{"link": "https://stripe.com/jobs/123"}],
                        "description": "Experience with PostgreSQL, Redis, and Docker.",
                    }
                ]
            },
            target_role="Backend Engineer",
            fetched_at="2026-12-21T00:00:00Z",
        )
        self.assertEqual(len(g_jobs), 1)
        self.assertEqual(g_jobs[0].applyUrl, "https://stripe.com/jobs/123")

        # Unknown envelope fails closed with MONID_CONTRACT_CHANGED
        with self.assertRaises(MonidContractError) as ctx:
            normalize_crawl4ai_linkedin_jobs({"unexpected": []}, target_role="AI", fetched_at="2026-12-21T00:00:00Z")
        self.assertEqual(ctx.exception.code, MONID_CONTRACT_CHANGED_CODE)

    def test_hacklist_parser_filters_non_hackathons_and_expired(self) -> None:
        sample_md = """
- ### PWR Global Build ChallengeSpotlight
  PWR Verified
  Build AI agents. Full details: pwr.build/challenge
  HackathonAIFree to enter
  <b>$1,000</b> cash prize
  Total prizes
  Mar 31, 2027
  3 months left
  Online

- ### Old Expired Hack
  OldOrg Verified
  HackathonAI
  Jan 10, 2025
  Online

- ### Ecosystem Grant Program
  GrantOrg Verified
  GrantAIFree
  $50,000
  Total prizes
  Mar 31, 2027
  Online
"""
        hacks, warnings = parse_hacklist_crawl(
            {"results": {"content": sample_md}},
            fetched_at="2026-12-21T00:00:00Z",
            now_utc=datetime(2026, 12, 21, tzinfo=timezone.utc),
        )
        self.assertEqual(len(hacks), 1)
        self.assertEqual(hacks[0].title, "PWR Global Build Challenge")
        self.assertEqual(hacks[0].aggregatorBadge, "HackList Verified")
        self.assertFalse(hacks[0].officiallyVerified)
        self.assertEqual(hacks[0].prizeRaw, "$1,000 cash prize")
        self.assertEqual(hacks[0].prizeAmount, 1000.0)
        self.assertEqual(hacks[0].officialUrl, "https://pwr.build/challenge")
        self.assertTrue(any(w.code == "NON_HACKATHON_ENTRIES_FILTERED" for w in warnings))
        self.assertTrue(any(w.code == "EXPIRED_HACKATHONS_FILTERED" for w in warnings))

        with self.assertRaises(MonidContractError) as ctx:
            parse_hacklist_crawl({"results": {"content": "No listings here"}}, fetched_at="2026-12-21T00:00:00Z")
        self.assertEqual(ctx.exception.code, HACKLIST_LAYOUT_CHANGED_CODE)

    def test_reddit_verbatim_questions_and_matching_math(self) -> None:
        raw_content = (
            "Interview prep thread:\n"
            "Hey [u/whitepepperchick](/user/whitepepperchick/) - any update on your interview?\n"
            "How do you design access control for a RAG system over sensitive documents?\n"
            "Random statement without a question."
        )
        qs, _ = normalize_reddit_interview_questions(
            {
                "results": [
                    {
                        "title": "RAG Interview Prep",
                        "link": "https://www.reddit.com/r/AI_ML_DS_Prep/comments/abc/rag/",
                        "content": raw_content,
                    },
                    {
                        "title": "No question post",
                        "link": "https://www.reddit.com/r/learnmachinelearning/comments/def/noq/",
                        "content": "Just sharing my study notes here.",
                    },
                ]
            },
            fetched_at="2026-12-21T00:00:00Z",
        )
        self.assertEqual(len(qs), 1)
        self.assertIn(qs[0].text, raw_content)
        self.assertEqual(qs[0].disclaimer, "Community-reported, may be stale or unofficial")

        # Matching math: Known=1, Basic=0.5, Gap=0
        jobs, _ = normalize_crawl4ai_linkedin_jobs(
            {
                "rows": [
                    {
                        "job_id": "m1",
                        "title": "AI Engineer",
                        "company": "Acme",
                        "location": "Remote",
                        "url": "https://www.linkedin.com/jobs/view/99",
                        "description": "Requires Python, Docker, and RAG pipelines. Python is used daily.",
                    }
                ]
            },
            target_role="AI Engineer",
            fetched_at="2026-12-21T00:00:00Z",
        )
        reqs = extract_requirements_from_description(jobs[0].jobId, jobs[0].description)
        job_with_reqs = jobs[0].model_copy(update={"requirements": reqs})
        scored = score_job_against_profile(
            job_with_reqs,
            known_skills=["Python"],
            basic_skills=["Docker"],
            excluded_skills=[],
        )
        # 3 unique reqs (Python, Docker, RAG): (1 + 0.5) / 3 = 50%
        self.assertEqual(scored.matchScore, 50)

        # Demand counts distinct jobs (Python mentioned twice in 1 job -> 1/1)
        demand, sample_size = compute_skill_demand(
            [scored],
            known_skills=["Python"],
            basic_skills=["Docker"],
            learning_gaps=["RAG"],
            previous_demand={"python": 80},
            previous_fetched_at="2026-12-20T00:00:00Z",
        )
        self.assertEqual(sample_size, 1)
        py_item = next(d for d in demand if d.skillId == "python")
        self.assertEqual(py_item.jobCount, 1)
        self.assertEqual(py_item.trendDeltaPctPoints, 20)


class TestRecommendationRoutes(unittest.TestCase):
    def test_status_never_leaks_secrets_and_cache_miss_returns_404(self) -> None:
        client = TestClient(app)
        res = client.get("/api/recommendations/status")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("monidConfigured", body)
        self.assertNotIn("api_key", json.dumps(body).lower())
        self.assertNotIn("wallet", json.dumps(body).lower())

        miss = client.get("/api/recommendations/data/nonexistent-version")
        self.assertEqual(miss.status_code, 404)

        # Strict extra="forbid" and required explicit jobSource
        bad = client.post(
            "/api/recommendations/jobs/refresh",
            json={
                "profile": {"targetRole": "AI Engineer"},
                "location": "Remote",
                "arbitraryProvider": "evil",
            },
        )
        self.assertEqual(bad.status_code, 422)


if __name__ == "__main__":
    unittest.main()
