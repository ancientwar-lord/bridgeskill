import {
  CanonicalRecommendationBundleSchema,
  RecommendationStatusResponseSchema,
  type CanonicalRecommendationBundle,
  type JobSourceId,
  type RecommendationStatusResponse,
} from './recommendationsSchemas';

export interface RecommendationProfileInput {
  targetRole: string;
  experienceLevel?: string;
  knownSkills: string[];
  basicSkills: string[];
  learningGaps: string[];
  excludedSkills: string[];
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: { message?: string; code?: string } | string };
    if (typeof body.detail === 'string') return body.detail;
    if (body.detail?.message) {
      return body.detail.code ? `[${body.detail.code}] ${body.detail.message}` : body.detail.message;
    }
  } catch {
    // ignore non-JSON body
  }
  return `${fallback} (HTTP ${res.status})`;
}

export async function fetchRecommendationsStatus(
  signal?: AbortSignal,
): Promise<RecommendationStatusResponse> {
  const res = await fetch('/api/recommendations/status', { signal });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Failed to load recommendation status'));
  return RecommendationStatusResponseSchema.parse(await res.json());
}

export async function refreshHackathonsLive(
  payload: { profile: RecommendationProfileInput; location?: string },
  signal?: AbortSignal,
): Promise<CanonicalRecommendationBundle> {
  const res = await fetch('/api/recommendations/hackathons/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Hackathon refresh failed'));
  return CanonicalRecommendationBundleSchema.parse(await res.json());
}

export async function refreshInterviewsLive(
  payload: { profile: RecommendationProfileInput },
  signal?: AbortSignal,
): Promise<CanonicalRecommendationBundle> {
  const res = await fetch('/api/recommendations/interviews/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Interview questions refresh failed'));
  return CanonicalRecommendationBundleSchema.parse(await res.json());
}

export async function refreshJobsLive(
  payload: {
    profile: RecommendationProfileInput;
    location: string;
    jobSource: JobSourceId;
    demoLimit?: number;
  },
  signal?: AbortSignal,
): Promise<CanonicalRecommendationBundle> {
  const res = await fetch('/api/recommendations/jobs/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Jobs refresh failed'));
  return CanonicalRecommendationBundleSchema.parse(await res.json());
}

export async function fetchCachedRecommendationByVersion(
  dataVersion: string,
  signal?: AbortSignal,
): Promise<CanonicalRecommendationBundle> {
  const res = await fetch(`/api/recommendations/data/${encodeURIComponent(dataVersion)}`, {
    signal,
  });
  if (!res.ok) throw new Error(await parseErrorMessage(res, 'Cache lookup failed'));
  return CanonicalRecommendationBundleSchema.parse(await res.json());
}
