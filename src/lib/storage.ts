import type { RoadmapResponse } from './api';
import { clearAllRoadmapAskAiCache } from './roadmapAskAiStorage';
import { clearRecommendationCacheForWorkspace } from './recommendationsCache';
import { clearMilestoneStateForWorkspace } from './recommendationMilestoneStorage';
import {
  LEGACY_WORKSPACE_SCHEMA_VERSION,
  LegacyStoredWorkspaceV2Schema,
  SKILL_GAP_SCHEMA_VERSION,
  SKILL_GAP_STORAGE_KEY,
  StoredSkillGapAssessmentSchema,
  StoredSkillGapStateSchema,
  StoredUserProfileSchema,
  StoredWorkspaceSchema,
  USER_PROFILE_SCHEMA_VERSION,
  USER_PROFILE_STORAGE_KEY,
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_STORAGE_KEY,
  type StoredSkillGapAssessment,
  type StoredSkillGapState,
  type StoredUserProfile,
  type StoredWorkspace,
} from './storageSchemas';

export function generateWorkspaceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ws-${crypto.randomUUID()}`;
  }
  return `ws-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export {
  LEGACY_WORKSPACE_SCHEMA_VERSION,
  SKILL_GAP_SCHEMA_VERSION,
  SKILL_GAP_STORAGE_KEY,
  StoredSkillGapAssessmentSchema,
  StoredSkillGapStateSchema,
  StoredUserProfileSchema,
  StoredWorkspaceSchema,
  USER_PROFILE_SCHEMA_VERSION,
  USER_PROFILE_STORAGE_KEY,
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_STORAGE_KEY,
  type StoredSkillGapAssessment,
  type StoredSkillGapState,
  type StoredUserProfile,
  type StoredWorkspace,
};

export function getWorkspaceRoadmaps(workspace: StoredWorkspace | null): RoadmapResponse[] {
  if (!workspace) return [];
  if (Array.isArray(workspace.roadmaps)) {
    const validList = workspace.roadmaps.filter(
      (r): r is RoadmapResponse => Boolean(r && r.id && Array.isArray(r.tasks)),
    );
    if (
      workspace.roadmap &&
      workspace.roadmap.id &&
      Array.isArray(workspace.roadmap.tasks) &&
      !validList.some((r) => r.id === workspace.roadmap?.id)
    ) {
      return [workspace.roadmap, ...validList];
    }
    return validList;
  }
  if (workspace.roadmap && Array.isArray(workspace.roadmap.tasks)) {
    return [workspace.roadmap];
  }
  return [];
}

export function loadStoredWorkspace(): StoredWorkspace | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);

    // Current v3 workspace with stable workspaceId
    const checkedV3 = StoredWorkspaceSchema.safeParse(parsed);
    if (checkedV3.success) return checkedV3.data;

    // Explicit validated one-time migration from v2 -> v3 (preserves all data, generates workspaceId once)
    const checkedV2 = LegacyStoredWorkspaceV2Schema.safeParse(parsed);
    if (checkedV2.success) {
      const migrated: StoredWorkspace = {
        ...checkedV2.data,
        schemaVersion: WORKSPACE_SCHEMA_VERSION,
        workspaceId: generateWorkspaceId(),
      };
      saveStoredWorkspace(migrated);
      return migrated;
    }

    return null;
  } catch {
    return null;
  }
}

export function saveStoredWorkspace(data: StoredWorkspace): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload = {
      ...data,
      workspaceId: data.workspaceId?.trim() || generateWorkspaceId(),
      schemaVersion: WORKSPACE_SCHEMA_VERSION,
    };
    const checked = StoredWorkspaceSchema.safeParse(payload);
    if (!checked.success) return;
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(checked.data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Resets workspace, skill gap, profile, Ask AI cache, and current workspace's recommendation/milestone state.
 * Intentionally does NOT delete saved Prep items (`bridgeskill_prep_items`).
 */
export function clearStoredWorkspace(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const existing = loadStoredWorkspace();
    if (existing?.workspaceId) {
      clearRecommendationCacheForWorkspace(existing.workspaceId);
      clearMilestoneStateForWorkspace(existing.workspaceId);
    }
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    window.localStorage.removeItem(USER_PROFILE_STORAGE_KEY);
    clearStoredSkillGapState();
    clearAllRoadmapAskAiCache();
  } catch {
    // Ignore storage errors gracefully
  }
}

export function updateStoredRoadmap(roadmap: RoadmapResponse): void {
  const existing = loadStoredWorkspace();
  if (!existing) return;
  const prevList = getWorkspaceRoadmaps(existing);
  const hasMatch = prevList.some((r) => r.id === roadmap.id);
  const nextList = hasMatch
    ? prevList.map((r) => (r.id === roadmap.id ? roadmap : r))
    : [...prevList, roadmap];

  const nextWorkspace: StoredWorkspace = {
    ...existing,
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    roadmap: existing.roadmap?.id === roadmap.id || !existing.roadmap ? roadmap : existing.roadmap,
    roadmaps: nextList,
    activeRoadmapId: roadmap.id,
    updatedAt: new Date().toISOString(),
  };

  saveStoredWorkspace(nextWorkspace);

  // Sync completed roadmap subtasks into saved learning profile (including 0 completions)
  const savedProfile = loadStoredUserProfile();
  if (savedProfile) {
    const completedRoadmapSubtasks = dedupeStrings(
      nextList.flatMap((r) =>
        r.tasks.flatMap((t) => t.subtasks.filter((s) => s.completed).map((s) => s.title)),
      ),
    );
    saveStoredUserProfile({
      ...savedProfile,
      activeTracks: dedupeStrings(nextList.map((r) => r.title)),
      completedRoadmapSubtasks,
      updatedAt: new Date().toISOString(),
    });
  }
}

export function loadStoredSkillGapState(): StoredSkillGapState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SKILL_GAP_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const checked = StoredSkillGapStateSchema.safeParse(parsed);
    return checked.success ? checked.data : null;
  } catch {
    return null;
  }
}

export function saveStoredSkillGapState(data: StoredSkillGapState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload = {
      ...data,
      schemaVersion: SKILL_GAP_SCHEMA_VERSION,
    };
    const checked = StoredSkillGapStateSchema.safeParse(payload);
    if (!checked.success) return;
    window.localStorage.setItem(SKILL_GAP_STORAGE_KEY, JSON.stringify(checked.data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearStoredSkillGapState(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(SKILL_GAP_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}

function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function inferRoleFromGoal(goal: string): string {
  const lower = goal.toLowerCase();
  if (lower.includes('forward deployed') || lower.includes('fde')) return 'Forward Deployed Engineer';
  if (lower.includes('inference') || lower.includes('infra')) return 'AI Inference & Infra Engineer';
  if (lower.includes('ai engineer') || lower.includes('rag') || lower.includes('llm')) return 'AI Engineer';
  if (lower.includes('full-stack') || lower.includes('fullstack')) return 'Full-Stack Engineer';
  if (lower.includes('frontend') || lower.includes('react')) return 'Frontend Engineer';
  if (lower.includes('backend') || lower.includes('distributed')) return 'Backend Engineer';
  if (lower.includes('data')) return 'Data / ML Engineer';
  return '';
}

export function deriveProfileFromOnboarding(
  workspace: StoredWorkspace | null,
  skillGapState: StoredSkillGapState | null,
): StoredUserProfile {
  const careerGoal = (skillGapState?.goalPrompt || workspace?.careerPrompt || '').trim();
  const rawRole =
    skillGapState?.roleTitle && skillGapState.roleTitle !== 'Target Role'
      ? skillGapState.roleTitle.trim()
      : inferRoleFromGoal(careerGoal);

  const knownSkills: string[] = [];
  const basicSkills: string[] = [];
  const learningGaps: string[] = [];

  for (const item of skillGapState?.assessments ?? []) {
    if (item.level === 'know') knownSkills.push(item.name);
    else if (item.level === 'basic') basicSkills.push(item.name);
    else learningGaps.push(item.name);
  }

  const roadmaps = getWorkspaceRoadmaps(workspace);
  const activeTracks = dedupeStrings(roadmaps.map((r) => r.title));
  const completedRoadmapSubtasks = dedupeStrings(
    roadmaps.flatMap((r) =>
      r.tasks.flatMap((t) => t.subtasks.filter((s) => s.completed).map((s) => s.title)),
    ),
  );

  const detectedLevel = skillGapState?.detectedLevel?.trim();
  const experienceLevel =
    detectedLevel && detectedLevel !== 'Unspecified' ? detectedLevel : 'Fresher';

  return {
    schemaVersion: USER_PROFILE_SCHEMA_VERSION,
    targetRole: rawRole,
    careerGoal,
    experienceLevel,
    preferredLocation: 'Remote',
    knownSkills: dedupeStrings(knownSkills),
    basicSkills: dedupeStrings(basicSkills),
    learningGaps: dedupeStrings(learningGaps),
    excludedSkills: [],
    activeTracks,
    completedRoadmapSubtasks,
    updatedAt: new Date().toISOString(),
  };
}

export function loadStoredUserProfile(): StoredUserProfile | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const checked = StoredUserProfileSchema.safeParse(parsed);
    return checked.success ? checked.data : null;
  } catch {
    return null;
  }
}

export function saveStoredUserProfile(profile: StoredUserProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload = {
      ...profile,
      schemaVersion: USER_PROFILE_SCHEMA_VERSION,
    };
    const checked = StoredUserProfileSchema.safeParse(payload);
    if (!checked.success) return;
    window.localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(checked.data));
  } catch {
    // Ignore storage errors gracefully
  }
}

/**
 * Returns the merged, up-to-date learning profile combining Settings overrides with
 * latest Onboarding skill gap state & live completed roadmap subtasks.
 * When a workspace exists, live derived `activeTracks` and `completedRoadmapSubtasks`
 * are authoritative — even when 0 subtasks are completed.
 */
export function getUserLearningProfile(): StoredUserProfile {
  const workspace = loadStoredWorkspace();
  const skillGapState = loadStoredSkillGapState();
  const derived = deriveProfileFromOnboarding(workspace, skillGapState);
  const saved = loadStoredUserProfile();

  if (!saved) return derived;

  const hasWorkspace = workspace !== null;

  return {
    ...derived,
    ...saved,
    experienceLevel:
      saved.experienceLevel && saved.experienceLevel !== 'Unspecified'
        ? saved.experienceLevel
        : 'Fresher',
    preferredLocation: saved.preferredLocation || 'Remote',
    schemaVersion: USER_PROFILE_SCHEMA_VERSION,
    activeTracks: hasWorkspace ? derived.activeTracks : saved.activeTracks,
    completedRoadmapSubtasks: hasWorkspace
      ? derived.completedRoadmapSubtasks
      : saved.completedRoadmapSubtasks,
  };
}
