"""Deterministic skill requirement extraction and per-distinct-job frequency counting."""

import hashlib
import re

from api.services.recommendations.models import CanonicalJob, JobRequirement, SkillDemandItem

MAX_SKILL_DEMAND_ITEMS = 30

# Canonical skill_id -> (display_name, list of regex patterns)
SKILL_ALIAS_DICTIONARY: dict[str, tuple[str, tuple[str, ...]]] = {
    "python": ("Python", (r"\bpython\b",)),
    "typescript": ("TypeScript", (r"\btypescript\b", r"\bts\b")),
    "javascript": ("JavaScript", (r"\bjavascript\b", r"\bjs\b")),
    "react": ("React", (r"\breact(?:\.js|js)?\b",)),
    "nextjs": ("Next.js", (r"\bnext\.?js\b",)),
    "nodejs": ("Node.js", (r"\bnode\.?js\b",)),
    "fastapi": ("FastAPI", (r"\bfastapi\b",)),
    "sql": ("SQL", (r"\bsql\b",)),
    "postgresql": ("PostgreSQL", (r"\bpostgres(?:ql)?\b",)),
    "redis": ("Redis", (r"\bredis\b",)),
    "docker": ("Docker", (r"\bdocker\b",)),
    "kubernetes": ("Kubernetes", (r"\bkubernetes\b", r"\bk8s\b")),
    "aws": ("AWS", (r"\baws\b", r"\bamazon web services\b")),
    "gcp": ("GCP", (r"\bgcp\b", r"\bgoogle cloud\b")),
    "pytorch": ("PyTorch", (r"\bpytorch\b",)),
    "tensorflow": ("TensorFlow", (r"\btensorflow\b",)),
    "llm": ("LLMs", (r"\bllms?\b", r"\blarge language models?\b")),
    "rag": ("RAG", (r"\brag\b", r"\bretrieval[- ]augmented generation\b")),
    "agents": ("AI Agents", (r"\bai agents?\b", r"\bagentic\b", r"\btool calling\b")),
    "langchain": ("LangChain", (r"\blangchain\b", r"\blanggraph\b")),
    "evals": ("LLM Evals", (r"\bevals?\b", r"\bevaluation pipelines?\b")),
    "vector-db": ("Vector Databases", (r"\bvector (?:db|database|search|store)s?\b", r"\bpinecone\b", r"\bpgvector\b")),
    "kafka": ("Kafka", (r"\bkafka\b",)),
    "graphql": ("GraphQL", (r"\bgraphql\b",)),
    "git": ("Git", (r"\bgit\b",)),
    "cicd": ("CI/CD", (r"\bci/cd\b", r"\bgithub actions\b")),
    "rest-api": ("REST APIs", (r"\brest(?:ful)? apis?\b",)),
    "distributed-systems": ("Distributed Systems", (r"\bdistributed systems?\b",)),
    "system-design": ("System Design", (r"\bsystem design\b",)),
    "vllm": ("vLLM / Inference", (r"\bvllm\b", r"\btensorrt\b", r"\binference optimization\b")),
    "go": ("Go", (r"\bgolang\b",)),
    "rust": ("Rust", (r"\brust\b",)),
    "java": ("Java", (r"\bjava\b",)),
    "mlops": ("MLOps", (r"\bmlops\b",)),
    "fine-tuning": ("Fine-Tuning", (r"\bfine[- ]?tuning\b", r"\blora\b")),
}

_COMPILED_ALIASES: list[tuple[str, str, list[re.Pattern[str]]]] = [
    (skill_id, display, [re.compile(pat, re.IGNORECASE) for pat in patterns])
    for skill_id, (display, patterns) in SKILL_ALIAS_DICTIONARY.items()
]


def normalize_skill_key(name: str) -> str:
    cleaned = name.strip().lower()
    for skill_id, display, patterns in _COMPILED_ALIASES:
        if cleaned == skill_id or cleaned == display.lower():
            return skill_id
        if any(p.search(cleaned) for p in patterns):
            return skill_id
    return re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-") or "unknown"


def _req_id(job_id: str, skill_id: str) -> str:
    return f"req-{hashlib.sha256(f'{job_id}|{skill_id}'.encode('utf-8')).hexdigest()[:10]}"


def extract_requirements_from_description(job_id: str, description: str | None) -> list[JobRequirement]:
    """Extract deterministic normalized requirements + evidence excerpt from a single job description."""
    if not description or not description.strip():
        return []

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", description) if s.strip()]
    requirements: list[JobRequirement] = []

    for skill_id, display_name, patterns in _COMPILED_ALIASES:
        matched_excerpt: str | None = None
        for sentence in sentences:
            if any(p.search(sentence) for p in patterns):
                matched_excerpt = sentence[:180]
                break
        if matched_excerpt:
            requirements.append(
                JobRequirement(
                    requirementId=_req_id(job_id, skill_id),
                    skillId=skill_id,
                    skillName=display_name,
                    evidenceExcerpt=matched_excerpt,
                    sourceJobId=job_id,
                )
            )
    return requirements


def compute_skill_demand(
    jobs: list[CanonicalJob],
    *,
    known_skills: list[str],
    basic_skills: list[str],
    learning_gaps: list[str],
    previous_demand: dict[str, int] | None = None,
    previous_fetched_at: str | None = None,
) -> tuple[list[SkillDemandItem], int]:
    """
    Count each skill at most ONCE per distinct job.
    Denominator = count of jobs where >=1 requirement was detected.
    """
    jobs_with_reqs = [j for j in jobs if j.descriptionStatus == "available" and len(j.requirements) > 0]
    sample_size = len(jobs_with_reqs)
    if sample_size == 0:
        return [], 0

    known_set = {normalize_skill_key(s) for s in known_skills}
    basic_set = {normalize_skill_key(s) for s in basic_skills}
    gap_set = {normalize_skill_key(s) for s in learning_gaps}

    counts: dict[str, tuple[str, int]] = {}
    for job in jobs_with_reqs:
        seen_in_job: set[str] = set()
        for req in job.requirements:
            if req.skillId in seen_in_job:
                continue
            seen_in_job.add(req.skillId)
            prev_name, prev_count = counts.get(req.skillId, (req.skillName, 0))
            counts[req.skillId] = (prev_name, prev_count + 1)

    items: list[SkillDemandItem] = []
    for skill_id, (skill_name, job_count) in counts.items():
        pct = round((job_count / sample_size) * 100)
        if skill_id in known_set:
            user_state = "know"
        elif skill_id in basic_set:
            user_state = "basic"
        elif skill_id in gap_set:
            user_state = "gap"
        else:
            user_state = "unassessed"

        delta: int | None = None
        prev_ts: str | None = None
        if previous_demand is not None and skill_id in previous_demand and previous_fetched_at:
            delta = pct - previous_demand[skill_id]
            prev_ts = previous_fetched_at

        items.append(
            SkillDemandItem(
                skillId=skill_id,
                skillName=skill_name,
                jobCount=job_count,
                sampleSize=sample_size,
                percentage=pct,
                userState=user_state,  # type: ignore[arg-type]
                trendDeltaPctPoints=delta,
                previousFetchedAt=prev_ts,
            )
        )

    items.sort(key=lambda x: (-x.jobCount, x.skillName.lower()))
    return items[:MAX_SKILL_DEMAND_ITEMS], sample_size
