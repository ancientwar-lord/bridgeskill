"""Pure deterministic job matching (Known=1, Basic=0.5, Gap=0; null when requirements or skills absent)."""

from api.services.recommendations.models import CanonicalJob
from api.services.recommendations.requirements import normalize_skill_key


def score_job_against_profile(
    job: CanonicalJob,
    *,
    known_skills: list[str],
    basic_skills: list[str],
    excluded_skills: list[str] | None = None,
) -> CanonicalJob:
    """
    Formula: round(100 * (knownMatches + 0.5 * basicMatches) / totalDetectedRequirements).
    Returns matchScore=None when requirements or positive selected skills are absent.
    Excluded skills are never used for positive matching.
    """
    excluded_set = {normalize_skill_key(s) for s in (excluded_skills or [])}
    known_set = {normalize_skill_key(s) for s in known_skills} - excluded_set
    basic_set = ({normalize_skill_key(s) for s in basic_skills} - excluded_set) - known_set

    unique_reqs: dict[str, str] = {}
    for req in job.requirements:
        if req.skillId not in unique_reqs:
            unique_reqs[req.skillId] = req.skillName

    total_reqs = len(unique_reqs)
    if total_reqs == 0 or (len(known_set) == 0 and len(basic_set) == 0):
        return job.model_copy(
            update={
                "matchScore": None,
                "matchedSkills": [],
                "missingSkills": list(unique_reqs.values()),
            }
        )

    known_matches = 0
    basic_matches = 0
    matched: list[str] = []
    missing: list[str] = []

    for skill_id, skill_name in unique_reqs.items():
        if skill_id in known_set:
            known_matches += 1
            matched.append(skill_name)
        elif skill_id in basic_set:
            basic_matches += 1
            matched.append(f"{skill_name} (Basic)")
        else:
            missing.append(skill_name)

    score = round(100 * (known_matches + 0.5 * basic_matches) / total_reqs)
    return job.model_copy(
        update={
            "matchScore": score,
            "matchedSkills": matched,
            "missingSkills": missing,
        }
    )
