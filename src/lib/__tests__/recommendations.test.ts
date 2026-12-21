import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoadmapResponse } from '../api';
import {
  createInitialMilestoneState,
  detectMilestoneTransition,
  getCompletedParentTaskKeys,
} from '../recommendationMilestones';
import {
  computeJobMatch,
  filterAndSortJobsLocally,
} from '../recommendationsMatching';
import {
  clearRecommendationCacheForWorkspace,
  computeProfileHash,
  loadLocalRecommendationCache,
  saveLocalRecommendationCache,
} from '../recommendationsCache';
import type { CanonicalJob, CanonicalRecommendationBundle } from '../recommendationsSchemas';
import {
  clearStoredWorkspace,
  loadStoredWorkspace,
  WORKSPACE_STORAGE_KEY,
  LEGACY_WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_SCHEMA_VERSION,
} from '../storage';
import type { StoredUserProfile } from '../storageSchemas';

function makeRoadmap(id: string, tasks: Array<{ id: string; completedFlags: boolean[] }>): RoadmapResponse {
  return {
    id,
    title: `Track ${id}`,
    description: 'Test track',
    tasks: tasks.map((t) => {
      const done = t.completedFlags.filter(Boolean).length;
      const total = t.completedFlags.length;
      const pct = total === 0 ? 0 : Math.round((done / total) * 100);
      return {
        id: t.id,
        title: `Task ${t.id}`,
        category: 'Core',
        subtasks: t.completedFlags.map((c, idx) => ({
          id: `${t.id}-sub-${idx + 1}`,
          title: `Sub ${idx + 1}`,
          completed: c,
        })),
        progressPercentage: pct,
        status: pct === 100 ? 'completed' : pct > 0 ? 'in-progress' : 'pending',
      };
    }),
  };
}

describe('recommendationMilestones', () => {
  it('triggers interviews at 2 subtasks, hackathons at 1st task, jobs at 2nd task, and never on uncomplete/recomplete or 2->3', () => {
    const wsId = 'ws-test-1';
    let state = createInitialMilestoneState(wsId);

    // 1 subtask completed (0 -> 1 sub, 0 tasks) => none
    const r0 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [false, false, false] }, { id: 't2', completedFlags: [false, false] }, { id: 't3', completedFlags: [false] }])];
    const r1 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [true, false, false] }, { id: 't2', completedFlags: [false, false] }, { id: 't3', completedFlags: [false] }])];
    const d1 = detectMilestoneTransition({ previousRoadmaps: r0, nextRoadmaps: r1, milestoneState: state });
    expect(d1.trigger).toBe('none');

    // 2nd subtask completed (1 -> 2 subs, 0 tasks) => 'interviews'
    const r2 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [true, true, false] }, { id: 't2', completedFlags: [false, false] }, { id: 't3', completedFlags: [false] }])];
    const d2 = detectMilestoneTransition({ previousRoadmaps: r1, nextRoadmaps: r2, milestoneState: state });
    expect(d2.trigger).toBe('interviews');
    expect(d2.nextDetectedState.detectedInterviewSubtaskCount).toBe(2);
    state = d2.nextDetectedState;

    // Uncomplete & recomplete 2nd subtask => 'none' (already detected)
    const dUn = detectMilestoneTransition({ previousRoadmaps: r2, nextRoadmaps: r1, milestoneState: state });
    expect(dUn.trigger).toBe('none');
    const dRe = detectMilestoneTransition({ previousRoadmaps: r1, nextRoadmaps: r2, milestoneState: state });
    expect(dRe.trigger).toBe('none');

    // 3rd subtask completes 1st parent task (0 -> 1 task) => 'hackathons'
    const r3 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [true, true, true] }, { id: 't2', completedFlags: [false, false] }, { id: 't3', completedFlags: [false] }])];
    const d3 = detectMilestoneTransition({ previousRoadmaps: r2, nextRoadmaps: r3, milestoneState: state });
    expect(d3.trigger).toBe('hackathons');
    expect(d3.nextDetectedState.detectedHackathons).toBe(true);
    state = d3.nextDetectedState;

    // 4th subtask (t2 sub 1) => 'interviews' (every 2 subtasks!)
    const r4 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [true, true, true] }, { id: 't2', completedFlags: [true, false] }, { id: 't3', completedFlags: [false] }])];
    const d4 = detectMilestoneTransition({ previousRoadmaps: r3, nextRoadmaps: r4, milestoneState: state });
    expect(d4.trigger).toBe('interviews');
    expect(d4.nextDetectedState.detectedInterviewSubtaskCount).toBe(4);
    state = d4.nextDetectedState;

    // 5th subtask completes 2nd parent task (1 -> 2 tasks) => 'jobs'
    const r5 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [true, true, true] }, { id: 't2', completedFlags: [true, true] }, { id: 't3', completedFlags: [false] }])];
    const d5 = detectMilestoneTransition({ previousRoadmaps: r4, nextRoadmaps: r5, milestoneState: state });
    expect(d5.trigger).toBe('jobs');
    expect(d5.nextDetectedState.detectedJobs).toBe(true);
    state = d5.nextDetectedState;

    // 6th subtask completes 3rd parent task (2 -> 3 tasks): no parent-task auto-popup (jobs/hackathons),
    // only new 6-subtask interview bucket
    const r6 = [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [true, true, true] }, { id: 't2', completedFlags: [true, true] }, { id: 't3', completedFlags: [true] }])];
    const d6 = detectMilestoneTransition({ previousRoadmaps: r5, nextRoadmaps: r6, milestoneState: state });
    expect(d6.trigger).toBe('interviews');
  });

  it('ignores empty-subtask tasks and handles same task ID across different roadmaps', () => {
    const rm1 = makeRoadmap('rm-a', [{ id: 'shared-task', completedFlags: [true] }, { id: 'empty-task', completedFlags: [] }]);
    const rm2 = makeRoadmap('rm-b', [{ id: 'shared-task', completedFlags: [true] }]);
    const keys = getCompletedParentTaskKeys([rm1, rm2]);
    expect(keys.size).toBe(2);
  });
});

describe('recommendationsMatching', () => {
  const sampleJob: CanonicalJob = {
    jobId: 'job-1',
    title: 'AI Engineer',
    company: 'Acme',
    role: 'AI Engineer',
    location: 'Remote',
    sourceType: 'crawl4ai_linkedin',
    sourceName: 'LinkedIn',
    sourceUrl: 'https://www.linkedin.com/jobs/view/1',
    description: 'Python, Docker, RAG',
    descriptionStatus: 'available',
    fetchedAt: '2026-12-21T00:00:00Z',
    requirements: [
      { requirementId: 'r1', skillId: 'python', skillName: 'Python', evidenceExcerpt: 'Python', sourceJobId: 'job-1' },
      { requirementId: 'r2', skillId: 'docker', skillName: 'Docker', evidenceExcerpt: 'Docker', sourceJobId: 'job-1' },
      { requirementId: 'r3', skillId: 'rag', skillName: 'RAG', evidenceExcerpt: 'RAG', sourceJobId: 'job-1' },
    ],
    matchedSkills: [],
    missingSkills: [],
  };

  it('computes Known=1, Basic=0.5, Gap=0, excludes excludedSkills, and returns null when empty', () => {
    const res = computeJobMatch(sampleJob, {
      selectedKnownSkills: ['Python', 'Docker'],
      selectedBasicSkills: ['RAG'],
      excludedSkills: ['Docker'],
    });
    // Python (1) + RAG (0.5) / 3 = 50%, Docker excluded
    expect(res.matchScore).toBe(50);

    const emptySkills = computeJobMatch(sampleJob, {
      selectedKnownSkills: [],
      selectedBasicSkills: [],
    });
    expect(emptySkills.matchScore).toBeNull();

    const sorted = filterAndSortJobsLocally([sampleJob], {
      selectedKnownSkills: ['Python'],
      selectedBasicSkills: [],
      filterSkillId: 'rag',
    });
    expect(sorted).toHaveLength(1);
    expect(sorted[0].matchScore).toBe(33);
  });
});

describe('recommendationsCache & v2->v3 workspaceId migration', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    const mockStorage = {
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    };
    vi.stubGlobal('window', { localStorage: mockStorage });
  });

  it('migrates v2 workspace once to v3 with stable workspaceId and isolates cache with zero fetch calls', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    store.set(
      WORKSPACE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: LEGACY_WORKSPACE_SCHEMA_VERSION,
        onboarded: true,
        careerPrompt: 'AI Engineer',
        roadmap: makeRoadmap('rm-1', [{ id: 't1', completedFlags: [false] }]),
        roadmaps: [makeRoadmap('rm-1', [{ id: 't1', completedFlags: [false] }])],
        updatedAt: '2026-12-20T00:00:00Z',
      }),
    );

    const migrated1 = loadStoredWorkspace();
    expect(migrated1?.schemaVersion).toBe(WORKSPACE_SCHEMA_VERSION);
    expect(migrated1?.workspaceId).toMatch(/^ws-/);

    const migrated2 = loadStoredWorkspace();
    expect(migrated2?.workspaceId).toBe(migrated1?.workspaceId);

    const profile: StoredUserProfile = {
      targetRole: 'AI Engineer',
      careerGoal: 'AI Engineer',
      experienceLevel: 'Unspecified',
      knownSkills: ['Python'],
      basicSkills: [],
      learningGaps: ['RAG'],
      excludedSkills: [],
      activeTracks: [],
      completedRoadmapSubtasks: [],
      updatedAt: '2026-12-21T00:00:00Z',
    };
    const profileHash = computeProfileHash(profile);
    const bundle: CanonicalRecommendationBundle = {
      schemaVersion: 'v1-recommendations',
      kind: 'hackathons',
      dataVersion: 'rec-hack-123',
      queryHash: 'abc',
      normalizationVersion: 'v1-phase1',
      fetchedAt: '2026-12-21T00:00:00Z',
      expiresAt: '2099-01-01T00:00:00Z',
      collectionStatus: 'complete',
      monidRunCount: 1,
      durationMs: 1200,
      actualCostUsd: 0.001,
      costKnown: true,
      sampleSizeDescriptions: 0,
      jobs: [],
      skillDemand: [],
      questions: [],
      hackathons: [],
      warnings: [],
      endpointContractVersions: {},
    };

    const wsId = migrated1!.workspaceId;
    saveLocalRecommendationCache({ workspaceId: wsId, kind: 'hackathons', profileHash, bundle });
    const hit = loadLocalRecommendationCache({ workspaceId: wsId, kind: 'hackathons', profileHash });
    expect(hit.bundle?.dataVersion).toBe('rec-hack-123');
    expect(hit.isStale).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Workspace reset clears workspace recommendation cache
    clearStoredWorkspace();
    clearRecommendationCacheForWorkspace(wsId);
    expect(loadLocalRecommendationCache({ workspaceId: wsId, kind: 'hackathons', profileHash }).bundle).toBeNull();
  });
});
