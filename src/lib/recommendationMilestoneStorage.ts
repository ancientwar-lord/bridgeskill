import { z } from 'zod/v4';
import {
  createInitialMilestoneState,
  type MilestoneState,
} from './recommendationMilestones';

const MILESTONE_KEY_PREFIX = 'bridgeskill_milestones_v1';

const MilestoneStateSchema = z.object({
  schemaVersion: z.literal('v1-milestones'),
  workspaceId: z.string().min(1),
  detectedHackathons: z.boolean(),
  detectedJobs: z.boolean(),
  detectedInterviewSubtaskCount: z.number().int().min(0),
  autoShownHackathons: z.boolean(),
  autoShownJobs: z.boolean(),
  autoShownInterviewSubtaskCount: z.number().int().min(0),
  updatedAt: z.string().min(1),
});

export interface MilestoneLoadResult {
  state: MilestoneState;
  warning: string | null;
}

export interface MilestoneSaveResult {
  ok: boolean;
  warning: string | null;
}

function keyForWorkspace(workspaceId: string): string {
  return `${MILESTONE_KEY_PREFIX}:${workspaceId}`;
}

export function loadMilestoneState(workspaceId: string): MilestoneLoadResult {
  const fallback = createInitialMilestoneState(workspaceId);
  if (typeof window === 'undefined' || !window.localStorage || !workspaceId) {
    return { state: fallback, warning: null };
  }
  const key = keyForWorkspace(workspaceId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { state: fallback, warning: null };
    const parsed: unknown = JSON.parse(raw);
    const checked = MilestoneStateSchema.safeParse(parsed);
    if (!checked.success || checked.data.workspaceId !== workspaceId) {
      window.localStorage.removeItem(key);
      return {
        state: fallback,
        warning: 'Corrupt milestone state was reset safely.',
      };
    }
    return { state: checked.data, warning: null };
  } catch {
    return {
      state: fallback,
      warning: 'Could not read stored milestone state; using session state.',
    };
  }
}

export function saveMilestoneState(state: MilestoneState): MilestoneSaveResult {
  if (typeof window === 'undefined' || !window.localStorage || !state.workspaceId) {
    return { ok: false, warning: 'Browser storage is unavailable.' };
  }
  try {
    const checked = MilestoneStateSchema.safeParse(state);
    if (!checked.success) {
      return { ok: false, warning: 'Invalid milestone state was not persisted.' };
    }
    window.localStorage.setItem(keyForWorkspace(state.workspaceId), JSON.stringify(checked.data));
    return { ok: true, warning: null };
  } catch {
    return {
      ok: false,
      warning: 'Could not persist milestone state (storage quota); guarding in session memory.',
    };
  }
}

export function clearMilestoneStateForWorkspace(workspaceId: string): void {
  if (typeof window === 'undefined' || !window.localStorage || !workspaceId) return;
  try {
    window.localStorage.removeItem(keyForWorkspace(workspaceId));
  } catch {
    // Ignore storage errors gracefully
  }
}
