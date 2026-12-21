import { z } from 'zod/v4';

export const RecommendationKindSchema = z.enum(['hackathons', 'interviews', 'jobs']);
export type RecommendationKind = z.infer<typeof RecommendationKindSchema>;

export const JobSourceIdSchema = z.enum(['crawl4ai_linkedin', 'litescrape_google']);
export type JobSourceId = z.infer<typeof JobSourceIdSchema>;

export const SourceWarningSchema = z.object({
  warningId: z.string(),
  code: z.string(),
  safeMessage: z.string(),
});

export const JobRequirementSchema = z.object({
  requirementId: z.string(),
  skillId: z.string(),
  skillName: z.string(),
  evidenceExcerpt: z.string(),
  sourceJobId: z.string(),
});

export const CanonicalJobSchema = z.object({
  jobId: z.string(),
  title: z.string(),
  company: z.string(),
  role: z.string(),
  location: z.string(),
  sourceType: JobSourceIdSchema,
  sourceName: z.string(),
  sourceUrl: z.string(),
  applyUrl: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  descriptionStatus: z.enum(['available', 'unavailable']),
  salary: z.string().nullable().optional(),
  seniority: z.string().nullable().optional(),
  employmentType: z.string().nullable().optional(),
  postedAt: z.string().nullable().optional(),
  applicantsCount: z.number().nullable().optional(),
  fetchedAt: z.string(),
  requirements: z.array(JobRequirementSchema).default([]),
  matchScore: z.number().nullable().optional(),
  matchedSkills: z.array(z.string()).default([]),
  missingSkills: z.array(z.string()).default([]),
});

export const SkillDemandItemSchema = z.object({
  skillId: z.string(),
  skillName: z.string(),
  jobCount: z.number(),
  sampleSize: z.number(),
  percentage: z.number(),
  userState: z.enum(['know', 'basic', 'gap', 'unassessed']),
  trendDeltaPctPoints: z.number().nullable().optional(),
  previousFetchedAt: z.string().nullable().optional(),
});

export const CanonicalQuestionSchema = z.object({
  questionId: z.string(),
  text: z.string(),
  sourceType: z.literal('reddit'),
  sourceName: z.string(),
  sourceUrl: z.string(),
  sourceTitle: z.string(),
  excerpt: z.string(),
  extractionMethod: z.string(),
  fetchedAt: z.string(),
  communityReported: z.boolean(),
  disclaimer: z.string(),
  matchedSkillIds: z.array(z.string()).default([]),
});

export const CanonicalHackathonSchema = z.object({
  hackathonId: z.string(),
  title: z.string(),
  organizer: z.string(),
  sourceName: z.string(),
  sourceType: z.literal('aggregator'),
  sourceUrl: z.string(),
  officialUrl: z.string().nullable().optional(),
  registrationUrl: z.string().nullable().optional(),
  aggregatorBadge: z.string().nullable().optional(),
  officiallyVerified: z.literal(false),
  statusRaw: z.string().nullable().optional(),
  statusNormalized: z.enum(['open', 'upcoming', 'unknown']),
  locationRaw: z.string().nullable().optional(),
  isOnline: z.boolean().nullable().optional(),
  dateTextRaw: z.string().nullable().optional(),
  endAt: z.string().nullable().optional(),
  themes: z.array(z.string()).default([]),
  prizeRaw: z.string().nullable().optional(),
  prizeAmount: z.number().nullable().optional(),
  prizeCurrency: z.string().nullable().optional(),
  fetchedAt: z.string(),
});

export const CanonicalRecommendationBundleSchema = z.object({
  schemaVersion: z.string(),
  kind: RecommendationKindSchema,
  dataVersion: z.string(),
  queryHash: z.string(),
  normalizationVersion: z.string(),
  jobSource: JobSourceIdSchema.nullable().optional(),
  fetchedAt: z.string(),
  expiresAt: z.string(),
  collectionStatus: z.enum(['complete', 'partial']),
  monidRunCount: z.number(),
  durationMs: z.number(),
  actualCostUsd: z.number().nullable(),
  costKnown: z.boolean(),
  sampleSizeDescriptions: z.number().default(0),
  jobs: z.array(CanonicalJobSchema).default([]),
  skillDemand: z.array(SkillDemandItemSchema).default([]),
  questions: z.array(CanonicalQuestionSchema).default([]),
  hackathons: z.array(CanonicalHackathonSchema).default([]),
  warnings: z.array(SourceWarningSchema).default([]),
  endpointContractVersions: z.record(z.string(), z.string()).default({}),
});

export const RecommendationStatusResponseSchema = z.object({
  monidConfigured: z.boolean(),
  monidCostCapsConfigured: z.boolean(),
  nebiusConfigured: z.boolean(),
  jobsMaxRuns: z.number(),
  hackathonsMaxRuns: z.number(),
  interviewsMaxRuns: z.number(),
  maxCostPerRunUsd: z.number(),
  maxCostPerRefreshUsd: z.number(),
  cacheTtlSec: z.number(),
  cacheLimitations: z.string(),
  phaseScopeNote: z.string(),
});

export type SourceWarning = z.infer<typeof SourceWarningSchema>;
export type JobRequirement = z.infer<typeof JobRequirementSchema>;
export type CanonicalJob = z.infer<typeof CanonicalJobSchema>;
export type SkillDemandItem = z.infer<typeof SkillDemandItemSchema>;
export type CanonicalQuestion = z.infer<typeof CanonicalQuestionSchema>;
export type CanonicalHackathon = z.infer<typeof CanonicalHackathonSchema>;
export type CanonicalRecommendationBundle = z.infer<typeof CanonicalRecommendationBundleSchema>;
export type RecommendationStatusResponse = z.infer<typeof RecommendationStatusResponseSchema>;
