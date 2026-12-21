import { ROADMAP_ASK_AI_SCHEMA_VERSION } from './roadmapAskAiLibrary';

export const ROADMAP_ASK_AI_CACHE_STORAGE_KEY = 'bridgeskill_roadmap_ask_ai_cache';

export interface CachedRoadmapAskAiEntry {
  key: string;
  schemaVersion: string;
  content: string;
  updatedAt: string;
}

export type RoadmapAskAiCacheMap = Record<string, CachedRoadmapAskAiEntry>;

/**
 * Collision-safe roadmap-scoped cache identity.
 */
export function buildRoadmapAskAiCacheKey(
  roadmapId: string,
  targetType: 'task' | 'subtask',
  targetItemId: string,
): string {
  return `${encodeURIComponent(roadmapId.trim())}::${targetType}::${encodeURIComponent(targetItemId.trim())}`;
}

function readJsonRecord<T extends Record<string, unknown>>(storageKey: string): T {
  if (typeof window === 'undefined' || !window.localStorage) return {} as T;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {} as T;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {} as T;
    }
    return parsed as T;
  } catch {
    return {} as T;
  }
}

function writeJsonRecord(storageKey: string, data: Record<string, unknown>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // Ignore quota / private-mode storage errors
  }
}

export function loadCachedRoadmapAskAi(
  askAiCacheKey: string,
): CachedRoadmapAskAiEntry | null {
  const map = readJsonRecord<RoadmapAskAiCacheMap>(ROADMAP_ASK_AI_CACHE_STORAGE_KEY);
  const entry = map[askAiCacheKey];
  if (!entry || typeof entry !== 'object') return null;
  if (entry.schemaVersion !== ROADMAP_ASK_AI_SCHEMA_VERSION) return null;
  if (typeof entry.content !== 'string' || !entry.content.trim()) return null;
  return entry;
}

export function saveCachedRoadmapAskAi(
  entry: Omit<CachedRoadmapAskAiEntry, 'schemaVersion' | 'updatedAt'>,
): void {
  if (!entry.content.trim()) return;
  const map = readJsonRecord<RoadmapAskAiCacheMap>(ROADMAP_ASK_AI_CACHE_STORAGE_KEY);
  map[entry.key] = {
    ...entry,
    schemaVersion: ROADMAP_ASK_AI_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
  writeJsonRecord(ROADMAP_ASK_AI_CACHE_STORAGE_KEY, map);
}

export function clearCachedRoadmapAskAi(askAiCacheKey: string): void {
  const map = readJsonRecord<RoadmapAskAiCacheMap>(ROADMAP_ASK_AI_CACHE_STORAGE_KEY);
  if (askAiCacheKey in map) {
    delete map[askAiCacheKey];
    writeJsonRecord(ROADMAP_ASK_AI_CACHE_STORAGE_KEY, map);
  }
}

export function clearAllRoadmapAskAiCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(ROADMAP_ASK_AI_CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
