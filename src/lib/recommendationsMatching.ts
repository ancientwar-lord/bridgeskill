import type { CanonicalHackathon, CanonicalJob, CanonicalQuestion } from './recommendationsSchemas';

export interface DeterministicMatchResult {
  matchScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
}

const ALIAS_MAP: Record<string, string> = {
  'react.js': 'react',
  reactjs: 'react',
  'next.js': 'nextjs',
  nextjs: 'nextjs',
  'node.js': 'nodejs',
  nodejs: 'nodejs',
  postgres: 'postgresql',
  postgresql: 'postgresql',
  k8s: 'kubernetes',
  ts: 'typescript',
  js: 'javascript',
  'ai agents': 'agents',
  agentic: 'agents',
  'llm evals': 'evals',
  llms: 'llm',
  'vector databases': 'vector-db',
  'rest apis': 'rest-api',
  'distributed systems': 'distributed-systems',
  'system design': 'system-design',
};

export function normalizeSkillId(name: string): string {
  const lower = name.trim().toLowerCase();
  if (ALIAS_MAP[lower]) return ALIAS_MAP[lower];
  return lower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'unknown';
}

/**
 * Pure deterministic matching function (ZERO network calls):
 * Known = 1, Basic = 0.5, Learning Gap = 0.
 * Score = round(100 * (knownMatches + 0.5 * basicMatches) / totalDetectedRequirements).
 * Returns null if requirements or positive selected skills are absent.
 */
export function computeJobMatch(
  job: CanonicalJob,
  params: {
    selectedKnownSkills: string[];
    selectedBasicSkills: string[];
    excludedSkills?: string[];
  },
): DeterministicMatchResult {
  const excludedSet = new Set((params.excludedSkills ?? []).map(normalizeSkillId));
  const knownSet = new Set(
    params.selectedKnownSkills.map(normalizeSkillId).filter((s) => !excludedSet.has(s)),
  );
  const basicSet = new Set(
    params.selectedBasicSkills
      .map(normalizeSkillId)
      .filter((s) => !excludedSet.has(s) && !knownSet.has(s)),
  );

  const uniqueReqs = new Map<string, string>();
  for (const req of job.requirements) {
    if (!uniqueReqs.has(req.skillId)) {
      uniqueReqs.set(req.skillId, req.skillName);
    }
  }

  const total = uniqueReqs.size;
  if (total === 0 || (knownSet.size === 0 && basicSet.size === 0)) {
    return {
      matchScore: null,
      matchedSkills: [],
      missingSkills: Array.from(uniqueReqs.values()),
    };
  }

  let knownMatches = 0;
  let basicMatches = 0;
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const [skillId, skillName] of uniqueReqs.entries()) {
    if (knownSet.has(skillId)) {
      knownMatches += 1;
      matchedSkills.push(skillName);
    } else if (basicSet.has(skillId)) {
      basicMatches += 1;
      matchedSkills.push(`${skillName} (Basic)`);
    } else {
      missingSkills.push(skillName);
    }
  }

  const matchScore = Math.round((100 * (knownMatches + 0.5 * basicMatches)) / total);
  return { matchScore, matchedSkills, missingSkills };
}

export function filterAndSortJobsLocally(
  jobs: CanonicalJob[],
  params: {
    selectedKnownSkills: string[];
    selectedBasicSkills: string[];
    excludedSkills?: string[];
    filterSkillId?: string | null;
  },
): CanonicalJob[] {
  const scored = jobs.map((job) => {
    const m = computeJobMatch(job, params);
    return {
      ...job,
      matchScore: m.matchScore,
      matchedSkills: m.matchedSkills,
      missingSkills: m.missingSkills,
    };
  });

  const filtered = params.filterSkillId
    ? scored.filter((j) => j.requirements.some((r) => r.skillId === params.filterSkillId))
    : scored;

  return filtered.sort((a, b) => {
    const scoreA = a.matchScore ?? -1;
    const scoreB = b.matchScore ?? -1;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return a.title.localeCompare(b.title);
  });
}

export function filterQuestionsLocally(
  questions: CanonicalQuestion[],
  filterSkillId: string | null,
): CanonicalQuestion[] {
  if (!filterSkillId) return questions;
  return questions.filter((q) => q.matchedSkillIds.includes(filterSkillId));
}

export function sortHackathonsBySkillOverlap(
  hackathons: CanonicalHackathon[],
  activeSkills: string[],
): CanonicalHackathon[] {
  const tokens = activeSkills.map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (tokens.length === 0) return hackathons;
  return [...hackathons].sort((a, b) => {
    const score = (h: CanonicalHackathon) => {
      const hay = `${h.title} ${h.themes.join(' ')}`.toLowerCase();
      return tokens.reduce((acc, t) => (hay.includes(t) ? acc + 1 : acc), 0);
    };
    return score(b) - score(a);
  });
}
