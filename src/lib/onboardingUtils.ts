import type { UserContext } from './api';
import type { SkillGapAssessmentLevel } from '../components/openui/schemas';
import type { StoredSkillGapAssessment, StoredSkillGapState } from './storage';

export const STARTER_PROMPTS = [
  {
    label: 'AI Engineer',
    text: 'Aiming for AI Engineer roles — Python, LLM APIs, RAG pipelines, agentic workflows, tool calling, and production evals.',
  },
  {
    label: 'Forward Deployed Engineer (FDE)',
    text: 'Targeting Forward Deployed Engineer (FDE) roles — rapid prototyping, full-stack integrations, LLM deployments, customer architecture, and debugging.',
  },
  {
    label: 'Inference & AI Infra Engineer',
    text: 'Targeting AI Inference & Infra Engineer roles — GPU serving, vLLM/TensorRT, quantization, latency optimization, Kubernetes, and distributed systems.',
  },
  {
    label: 'Backend Engineer',
    text: 'Targeting Backend Engineer roles — Python, FastAPI, PostgreSQL, Redis, distributed caching, Docker, and system design interviews.',
  },
  {
    label: 'Frontend Engineer',
    text: 'Targeting Frontend Engineer roles — TypeScript, React, modern CSS, state management, accessibility, testing, and Core Web Vitals performance.',
  },
  {
    label: 'Full-Stack Engineer',
    text: 'Targeting Full-Stack Engineer roles — React, TypeScript, Node.js/FastAPI, PostgreSQL, auth, API design, and end-to-end production deployment.',
  },
] as const;

/**
 * Strict assessment parser with ZERO ID/name synthesis and 4-8 skill count gating.
 * Rejects any entry missing a non-empty unique id, name, or category, invalid level values,
 * or assessment counts outside the 4 to 8 skill contract.
 */
export function parseSkillGapAssessments(raw: unknown): StoredSkillGapAssessment[] {
  if (!Array.isArray(raw) || raw.length < 4 || raw.length > 8) return [];
  const seenIds = new Set<string>();
  const parsed: StoredSkillGapAssessment[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') return [];
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    const category = typeof obj.category === 'string' ? obj.category.trim() : '';
    if (!id || !name || !category || seenIds.has(id)) {
      return [];
    }
    seenIds.add(id);

    const rawLevel = obj.level;
    let level: SkillGapAssessmentLevel | null;
    if (rawLevel === null || rawLevel === undefined) {
      level = null;
    } else if (rawLevel === 'know' || rawLevel === 'basic' || rawLevel === 'missing') {
      level = rawLevel;
    } else {
      return [];
    }

    parsed.push({ id, name, category, level });
  }

  return parsed;
}

export function buildSkillGapEnrichedPrompt(
  basePrompt: string,
  skillGapAssessment: StoredSkillGapState | null,
): string {
  if (!skillGapAssessment || skillGapAssessment.assessments.length === 0) return basePrompt;
  const known = skillGapAssessment.assessments
    .filter((a) => a.level === 'know')
    .map((a) => a.name);
  const basic = skillGapAssessment.assessments
    .filter((a) => a.level === 'basic')
    .map((a) => a.name);
  const unknown = skillGapAssessment.assessments
    .filter((a) => a.level === null || a.level === 'missing')
    .map((a) => a.name);

  if (known.length === 0 && basic.length === 0 && unknown.length === 0) {
    return basePrompt;
  }

  const parts = [basePrompt, '\nSkill Assessment Baseline:'];
  if (known.length > 0) {
    parts.push(`- Already know well (keep brief / skip basics): ${known.join(', ')}`);
  }
  if (basic.length > 0) {
    parts.push(`- Basic familiarity (strengthen & practice): ${basic.join(', ')}`);
  }
  if (unknown.length > 0) {
    parts.push(
      `- Not yet known / priority gaps (teach from fundamentals): ${unknown.join(', ')}`,
    );
  }
  return parts.join('\n');
}

export function buildSkillGapUserContext(
  skillGapAssessment: StoredSkillGapState | null,
): UserContext | undefined {
  if (!skillGapAssessment) return undefined;
  const ctx: UserContext = {};
  if (skillGapAssessment.roleTitle && skillGapAssessment.roleTitle !== 'Target Role') {
    ctx.targetRole = skillGapAssessment.roleTitle;
  }
  if (skillGapAssessment.detectedLevel && skillGapAssessment.detectedLevel !== 'Unspecified') {
    ctx.experienceLevel = skillGapAssessment.detectedLevel;
  }
  if (skillGapAssessment.assessments.length > 0) {
    ctx.skills = skillGapAssessment.assessments.map((a) => ({
      name: a.name,
      category: a.category,
      level: a.level,
    }));
  }
  return Object.keys(ctx).length > 0 ? ctx : undefined;
}

export function buildYoutubeSearchUrl(...terms: Array<string | undefined>): string {
  const query = terms.filter(Boolean).join(' ').trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
