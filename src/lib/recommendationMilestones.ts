import type { RoadmapResponse } from './api';
import { computeTaskProgress } from './taskProgress';
import type { RecommendationKind } from './recommendationsSchemas';

export interface MilestoneState {
  schemaVersion: 'v1-milestones';
  workspaceId: string;
  detectedHackathons: boolean;
  detectedJobs: boolean;
  /** Highest multiple of 2 subtasks already detected (0, 2, 4, 6...) */
  detectedInterviewSubtaskCount: number;
  autoShownHackathons: boolean;
  autoShownJobs: boolean;
  /** Highest multiple of 2 subtasks for which Interviews popup actually auto-opened */
  autoShownInterviewSubtaskCount: number;
  updatedAt: string;
}

export interface MilestoneDetectionResult {
  trigger: RecommendationKind | 'none';
  nextDetectedState: MilestoneState;
  detectedChanged: boolean;
}

export function createInitialMilestoneState(workspaceId: string): MilestoneState {
  return {
    schemaVersion: 'v1-milestones',
    workspaceId,
    detectedHackathons: false,
    detectedJobs: false,
    detectedInterviewSubtaskCount: 0,
    autoShownHackathons: false,
    autoShownJobs: false,
    autoShownInterviewSubtaskCount: 0,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Collision-safe completed parent-task keys across all committed roadmaps.
 * Empty-subtask tasks are NEVER counted as completed.
 */
export function getCompletedParentTaskKeys(roadmaps: ReadonlyArray<RoadmapResponse>): Set<string> {
  const keys = new Set<string>();
  const seenRoadmapIds = new Set<string>();

  for (const rm of roadmaps) {
    if (!rm?.id || seenRoadmapIds.has(rm.id)) continue;
    seenRoadmapIds.add(rm.id);
    for (const task of rm.tasks ?? []) {
      if (!task.subtasks || task.subtasks.length === 0) continue;
      if (computeTaskProgress(task.subtasks).status === 'completed') {
        keys.add(JSON.stringify([rm.id, task.id]));
      }
    }
  }
  return keys;
}

/** Collision-safe completed subtask keys across all committed roadmaps. */
export function getCompletedSubtaskKeys(roadmaps: ReadonlyArray<RoadmapResponse>): Set<string> {
  const keys = new Set<string>();
  const seenRoadmapIds = new Set<string>();

  for (const rm of roadmaps) {
    if (!rm?.id || seenRoadmapIds.has(rm.id)) continue;
    seenRoadmapIds.add(rm.id);
    for (const task of rm.tasks ?? []) {
      for (const sub of task.subtasks ?? []) {
        if (sub.completed) {
          keys.add(JSON.stringify([rm.id, task.id, sub.id]));
        }
      }
    }
  }
  return keys;
}

export function getNewlyCompletedKeys(
  previousKeys: ReadonlySet<string>,
  nextKeys: ReadonlySet<string>,
): string[] {
  const added: string[] = [];
  for (const k of nextKeys) {
    if (!previousKeys.has(k)) added.push(k);
  }
  return added;
}

/**
 * User-requested milestone transitions (only on genuine forward user toggle):
 * - 1st completed parent task (0 -> 1, 1 newly completed key, !detectedHackathons) -> 'hackathons'
 * - 2nd completed parent task (1 -> 2, 1 newly completed key, !detectedJobs) -> 'jobs'
 * - Every 2nd completed subtask (new multiple of 2 > detectedInterviewSubtaskCount, 1 newly completed subtask) -> 'interviews'
 *
 * Uncompletion, recompletion, 2 -> 3 parent tasks, and initial load NEVER auto-trigger.
 */
export function detectMilestoneTransition(params: {
  previousRoadmaps: ReadonlyArray<RoadmapResponse>;
  nextRoadmaps: ReadonlyArray<RoadmapResponse>;
  milestoneState: MilestoneState;
}): MilestoneDetectionResult {
  const prevTasks = getCompletedParentTaskKeys(params.previousRoadmaps);
  const nextTasks = getCompletedParentTaskKeys(params.nextRoadmaps);
  const newlyCompletedTasks = getNewlyCompletedKeys(prevTasks, nextTasks);

  const prevSubs = getCompletedSubtaskKeys(params.previousRoadmaps);
  const nextSubs = getCompletedSubtaskKeys(params.nextRoadmaps);
  const newlyCompletedSubs = getNewlyCompletedKeys(prevSubs, nextSubs);

  let nextState = { ...params.milestoneState };
  let detectedChanged = false;
  let trigger: RecommendationKind | 'none' = 'none';

  // 1. Check parent-task milestones (0 -> 1 hackathons, 1 -> 2 jobs)
  if (
    prevTasks.size === 0 &&
    nextTasks.size === 1 &&
    newlyCompletedTasks.length === 1 &&
    !nextState.detectedHackathons
  ) {
    nextState = {
      ...nextState,
      detectedHackathons: true,
      updatedAt: new Date().toISOString(),
    };
    detectedChanged = true;
    trigger = 'hackathons';
  } else if (
    prevTasks.size === 1 &&
    nextTasks.size === 2 &&
    newlyCompletedTasks.length === 1 &&
    !nextState.detectedJobs
  ) {
    nextState = {
      ...nextState,
      detectedJobs: true,
      updatedAt: new Date().toISOString(),
    };
    detectedChanged = true;
    trigger = 'jobs';
  }

  // 2. Check every 2nd completed subtask milestone -> Reddit Interview Questions
  const nextSubBucket = Math.floor(nextSubs.size / 2) * 2;
  if (
    newlyCompletedSubs.length === 1 &&
    nextSubs.size > prevSubs.size &&
    nextSubBucket >= 2 &&
    nextSubBucket > nextState.detectedInterviewSubtaskCount
  ) {
    nextState = {
      ...nextState,
      detectedInterviewSubtaskCount: nextSubBucket,
      updatedAt: new Date().toISOString(),
    };
    detectedChanged = true;
    // Parent-task milestone takes visual priority if both fire on the exact same click
    if (trigger === 'none') {
      trigger = 'interviews';
    }
  }

  return { trigger, nextDetectedState: nextState, detectedChanged };
}
