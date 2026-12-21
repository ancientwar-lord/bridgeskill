import {
  CanonicalRecommendationBundleSchema,
  type CanonicalRecommendationBundle,
  type JobSourceId,
  type RecommendationKind,
} from './recommendationsSchemas';
import type { StoredUserProfile } from './storageSchemas';

const CACHE_KEY_PREFIX = 'bridgeskill_rec_cache_v1';

export interface LocalCacheLookupResult {
  bundle: CanonicalRecommendationBundle | null;
  isStale: boolean;
  storageWarning: string | null;
}

export interface LocalCacheWriteResult {
  ok: boolean;
  warning: string | null;
}

function stableHash(input: string): string {
  // Deterministic 32-bit FNV-1a hex hash (sync, zero crypto async needed for localStorage key)
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function computeProfileHash(profile: StoredUserProfile): string {
  const norm = (arr: string[]) =>
    arr
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .sort();
  return stableHash(
    JSON.stringify({
      role: profile.targetRole.trim().toLowerCase(),
      level: profile.experienceLevel.trim().toLowerCase(),
      known: norm(profile.knownSkills),
      basic: norm(profile.basicSkills),
      gaps: norm(profile.learningGaps),
      excluded: norm(profile.excludedSkills),
    }),
  );
}

export function buildLocalRecommendationCacheKey(params: {
  workspaceId: string;
  kind: RecommendationKind;
  profileHash: string;
  location?: string;
  jobSource?: JobSourceId | null;
}): string {
  const loc = (params.location ?? '').trim().toLowerCase() || 'any';
  const src = params.jobSource ?? 'none';
  return `${CACHE_KEY_PREFIX}:${params.workspaceId}:${params.kind}:${params.profileHash}:${loc}:${src}`;
}

/**
 * Pure localStorage lookup — ZERO network calls.
 * Returns latest valid or stale entry so the dialog can render cached data immediately.
 */
export function loadLocalRecommendationCache(params: {
  workspaceId: string;
  kind: RecommendationKind;
  profileHash: string;
  location?: string;
  jobSource?: JobSourceId | null;
  nowMs?: number;
}): LocalCacheLookupResult {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { bundle: null, isStale: false, storageWarning: null };
  }
  const key = buildLocalRecommendationCacheKey(params);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { bundle: null, isStale: false, storageWarning: null };
    const parsed: unknown = JSON.parse(raw);
    const checked = CanonicalRecommendationBundleSchema.safeParse(parsed);
    if (!checked.success) {
      window.localStorage.removeItem(key);
      return {
        bundle: null,
        isStale: false,
        storageWarning: 'Corrupt local recommendation cache was cleared safely.',
      };
    }
    const now = params.nowMs ?? Date.now();
    const expiresMs = Date.parse(checked.data.expiresAt);
    const isStale = Number.isNaN(expiresMs) ? true : now > expiresMs;
    return { bundle: checked.data, isStale, storageWarning: null };
  } catch {
    return {
      bundle: null,
      isStale: false,
      storageWarning: 'Could not read local recommendation cache.',
    };
  }
}

export function saveLocalRecommendationCache(params: {
  workspaceId: string;
  kind: RecommendationKind;
  profileHash: string;
  location?: string;
  jobSource?: JobSourceId | null;
  bundle: CanonicalRecommendationBundle;
}): LocalCacheWriteResult {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, warning: 'Browser storage is unavailable.' };
  }
  const key = buildLocalRecommendationCacheKey(params);
  try {
    const checked = CanonicalRecommendationBundleSchema.safeParse(params.bundle);
    if (!checked.success) {
      return { ok: false, warning: 'Refused to cache invalid recommendation payload.' };
    }
    window.localStorage.setItem(key, JSON.stringify(checked.data));
    return { ok: true, warning: null };
  } catch {
    return {
      ok: false,
      warning: 'Local storage quota exceeded; data is shown for this session only.',
    };
  }
}

export function clearRecommendationCacheForWorkspace(workspaceId: string): void {
  if (typeof window === 'undefined' || !window.localStorage || !workspaceId) return;
  const prefix = `${CACHE_KEY_PREFIX}:${workspaceId}:`;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}
