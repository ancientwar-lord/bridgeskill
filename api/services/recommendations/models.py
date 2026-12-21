"""Canonical internal & response models for Phase 1 Fast Monid Recommendations."""

from typing import Literal

from pydantic import BaseModel, Field

RecommendationKind = Literal["hackathons", "interviews", "jobs"]
CollectionStatus = Literal["complete", "partial"]
DescriptionStatus = Literal["available", "unavailable"]

NORMALIZATION_VERSION = "v1-phase1"
CACHE_SCHEMA_VERSION = "v1-recommendations"


class SourceWarning(BaseModel):
    warningId: str
    code: str
    safeMessage: str


class JobRequirement(BaseModel):
    requirementId: str
    skillId: str
    skillName: str
    evidenceExcerpt: str
    sourceJobId: str


class CanonicalJob(BaseModel):
    jobId: str
    title: str
    company: str
    role: str
    location: str
    sourceType: Literal["crawl4ai_linkedin", "litescrape_google"]
    sourceName: str
    sourceUrl: str
    applyUrl: str | None = None
    description: str | None = None
    descriptionStatus: DescriptionStatus = "unavailable"
    salary: str | None = None
    seniority: str | None = None
    employmentType: str | None = None
    postedAt: str | None = None
    applicantsCount: int | None = None
    fetchedAt: str
    requirements: list[JobRequirement] = Field(default_factory=list)
    matchScore: int | None = None
    matchedSkills: list[str] = Field(default_factory=list)
    missingSkills: list[str] = Field(default_factory=list)


class SkillDemandItem(BaseModel):
    skillId: str
    skillName: str
    jobCount: int
    sampleSize: int
    percentage: int
    userState: Literal["know", "basic", "gap", "unassessed"] = "unassessed"
    trendDeltaPctPoints: int | None = None
    previousFetchedAt: str | None = None


class CanonicalQuestion(BaseModel):
    questionId: str
    text: str
    sourceType: Literal["reddit"] = "reddit"
    sourceName: str = "Reddit"
    sourceUrl: str
    sourceTitle: str
    excerpt: str
    extractionMethod: str = "verbatim-question-sentence"
    fetchedAt: str
    communityReported: bool = True
    disclaimer: str = "Community-reported, may be stale or unofficial"
    matchedSkillIds: list[str] = Field(default_factory=list)


class CanonicalHackathon(BaseModel):
    hackathonId: str
    title: str
    organizer: str
    sourceName: str = "HackList"
    sourceType: Literal["aggregator"] = "aggregator"
    sourceUrl: str
    officialUrl: str | None = None
    registrationUrl: str | None = None
    aggregatorBadge: str | None = None
    officiallyVerified: Literal[False] = False
    statusRaw: str | None = None
    statusNormalized: Literal["open", "upcoming", "unknown"] = "unknown"
    locationRaw: str | None = None
    isOnline: bool | None = None
    dateTextRaw: str | None = None
    endAt: str | None = None
    themes: list[str] = Field(default_factory=list)
    prizeRaw: str | None = None
    prizeAmount: float | None = None
    prizeCurrency: str | None = None
    fetchedAt: str


class CanonicalRecommendationBundle(BaseModel):
    schemaVersion: str = CACHE_SCHEMA_VERSION
    kind: RecommendationKind
    dataVersion: str
    queryHash: str
    normalizationVersion: str = NORMALIZATION_VERSION
    jobSource: Literal["crawl4ai_linkedin", "litescrape_google"] | None = None
    fetchedAt: str
    expiresAt: str
    collectionStatus: CollectionStatus = "complete"
    monidRunCount: int = 0
    durationMs: float = 0.0
    actualCostUsd: float | None = None
    costKnown: bool = True
    sampleSizeDescriptions: int = 0
    jobs: list[CanonicalJob] = Field(default_factory=list)
    skillDemand: list[SkillDemandItem] = Field(default_factory=list)
    questions: list[CanonicalQuestion] = Field(default_factory=list)
    hackathons: list[CanonicalHackathon] = Field(default_factory=list)
    warnings: list[SourceWarning] = Field(default_factory=list)
    endpointContractVersions: dict[str, str] = Field(default_factory=dict)


class RecommendationStatusResponse(BaseModel):
    monidConfigured: bool
    monidCostCapsConfigured: bool
    nebiusConfigured: bool
    jobsMaxRuns: int
    hackathonsMaxRuns: int
    interviewsMaxRuns: int
    maxCostPerRunUsd: float
    maxCostPerRefreshUsd: float
    cacheTtlSec: int
    cacheLimitations: str
    phaseScopeNote: str
