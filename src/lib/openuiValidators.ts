import { bridgeSkillParser } from './openui';
import type { RoadmapResponse, RoadmapSubtaskData, RoadmapTaskData } from './api';
import { sanitizeTaskResources } from './taskResources';
import {
  DiagramStepsArraySchema,
  NonEmptyStringSchema,
  QuizQuestionsArraySchema,
  SkillGapItemsArraySchema,
  SupportedCodeLanguageSchema,
  type QuizQuestionData,
  type SkillGapItemData,
} from '../components/openui/schemas';
import type { RoadmapAskAiConceptPayload } from '../components/openui/views/RoadmapAskAiConceptView';
import type { RoadmapAskAiDiagramPayload } from '../components/openui/views/RoadmapAskAiDiagramView';
import type { RoadmapAskAiCodePayload } from '../components/openui/views/RoadmapAskAiCodeView';
import type { RoadmapAskAiPracticePayload } from '../components/openui/views/RoadmapAskAiPracticeView';

interface ParsedElement {
  typeName?: string;
  props?: Record<string, unknown>;
}

export interface BaseValidationResult {
  isValid: boolean;
  fatalErrors: string[];
  warnings: string[];
}

export type CanonicalAskAiItem =
  | { kind: 'concept'; itemId: string; payload: RoadmapAskAiConceptPayload }
  | { kind: 'diagram'; itemId: string; payload: RoadmapAskAiDiagramPayload }
  | { kind: 'code'; itemId: string; payload: RoadmapAskAiCodePayload }
  | { kind: 'quiz'; itemId: string; payload: RoadmapAskAiPracticePayload };

export interface RoadmapAskAiValidationResult extends BaseValidationResult {
  hasConceptItem: boolean;
  itemsById: Record<string, CanonicalAskAiItem>;
}

export interface SkillGapValidationResult extends BaseValidationResult {
  roleTitle?: string;
  detectedLevel?: string;
  skills: SkillGapItemData[];
}

export interface RoadmapValidationResult extends BaseValidationResult {
  tracks: RoadmapResponse[];
}

export interface QuizValidationResult extends BaseValidationResult {
  title?: string;
  difficulty?: string;
  questions: QuizQuestionData[];
}

function asNonEmpty(val: unknown): string | null {
  const res = NonEmptyStringSchema.safeParse(val);
  return res.success ? res.data : null;
}

function parseWithBaseChecks(raw: string): {
  root: ParsedElement | null;
  fatalErrors: string[];
  warnings: string[];
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { root: null, fatalErrors: ['Empty OpenUI response.'], warnings: [] };
  }

  try {
    const parsed = bridgeSkillParser.parse(trimmed);
    const fatalErrors: string[] = [];
    const warnings: string[] = [];

    for (const err of parsed.meta.errors ?? []) {
      const msg = err.message || String(err);
      const code = (err as { code?: string }).code ?? '';
      if (code === 'warning' || /^warning:/i.test(msg)) {
        warnings.push(msg);
      } else {
        fatalErrors.push(msg);
      }
    }

    if (parsed.meta.incomplete) {
      fatalErrors.push('Incomplete OpenUI output.');
    }
    if ((parsed.meta.unresolved?.length ?? 0) > 0) {
      fatalErrors.push(`Unresolved references: ${parsed.meta.unresolved.join(', ')}`);
    }

    const root = parsed.root as unknown as ParsedElement | null;
    if (!root || root.typeName !== 'OpenUIWrapper') {
      fatalErrors.push('Missing valid OpenUIWrapper root.');
    }

    return { root, fatalErrors, warnings };
  } catch (err) {
    return {
      root: null,
      fatalErrors: [err instanceof Error ? err.message : 'Parser threw an unexpected error.'],
      warnings: [],
    };
  }
}

export function validateRoadmapAskAiResponse(raw: string): RoadmapAskAiValidationResult {
  const { root, fatalErrors, warnings } = parseWithBaseChecks(raw);
  const itemsById: Record<string, CanonicalAskAiItem> = {};
  let hasConceptItem = false;

  if (!root || root.typeName !== 'OpenUIWrapper') {
    return { isValid: false, hasConceptItem: false, itemsById, fatalErrors, warnings };
  }

  const layout = root.props?.layout;
  if (layout !== 'roadmap-ask-ai') {
    fatalErrors.push('OpenUIWrapper layout must be "roadmap-ask-ai" for Roadmap Ask AI.');
  }

  const children = Array.isArray(root.props?.children) ? root.props.children : [];
  if (children.length !== 1) {
    fatalErrors.push('Roadmap Ask AI root must contain exactly one RoadmapAskAiResponseBlock.');
  }

  const block = children[0] as ParsedElement | undefined;
  if (!block || block.typeName !== 'RoadmapAskAiResponseBlock') {
    fatalErrors.push('Roadmap Ask AI child must be RoadmapAskAiResponseBlock.');
    return { isValid: false, hasConceptItem: false, itemsById, fatalErrors, warnings };
  }

  const rawItems = Array.isArray(block.props?.items) ? block.props.items : [];
  if (rawItems.length === 0) {
    fatalErrors.push('RoadmapAskAiResponseBlock must contain at least one item.');
  }

  const seenItemIds = new Set<string>();
  const registerId = (id: string | null, label: string): string | null => {
    if (!id) {
      fatalErrors.push(`${label} is missing a non-empty itemId.`);
      return null;
    }
    if (seenItemIds.has(id)) {
      fatalErrors.push(`Duplicate itemId "${id}" in RoadmapAskAiResponseBlock.`);
      return null;
    }
    seenItemIds.add(id);
    return id;
  };

  for (const rawItem of rawItems) {
    if (!rawItem || typeof rawItem !== 'object') {
      fatalErrors.push('Invalid non-object item in RoadmapAskAiResponseBlock.');
      continue;
    }
    const item = rawItem as ParsedElement;
    const props = item.props ?? {};

    if (item.typeName === 'RoadmapAskAiConceptItem') {
      const itemId = registerId(asNonEmpty(props.itemId), 'RoadmapAskAiConceptItem');
      const conceptTitle = asNonEmpty(props.conceptTitle);
      const summary = asNonEmpty(props.summary);
      const commonMistake = asNonEmpty(props.commonMistake);
      const rawPoints = Array.isArray(props.keyPoints) ? props.keyPoints : [];
      const keyPoints = rawPoints
        .map((p) => asNonEmpty(p))
        .filter((p): p is string => p !== null);

      if (!conceptTitle || !summary || !commonMistake) {
        fatalErrors.push('RoadmapAskAiConceptItem has missing required text fields.');
      }
      if (keyPoints.length < 3 || keyPoints.length > 5 || keyPoints.length !== rawPoints.length) {
        fatalErrors.push('RoadmapAskAiConceptItem must have 3 to 5 non-empty keyPoints.');
      }
      if (itemId && conceptTitle && summary && commonMistake && keyPoints.length >= 3 && keyPoints.length <= 5) {
        hasConceptItem = true;
        itemsById[itemId] = {
          kind: 'concept',
          itemId,
          payload: { itemId, conceptTitle, summary, keyPoints, commonMistake },
        };
      }
    } else if (item.typeName === 'RoadmapAskAiDiagramItem') {
      const itemId = registerId(asNonEmpty(props.itemId), 'RoadmapAskAiDiagramItem');
      const title = asNonEmpty(props.title);
      const stepsRes = DiagramStepsArraySchema.safeParse(props.steps);
      const caption = typeof props.caption === 'string' && props.caption.trim()
        ? props.caption.trim()
        : undefined;

      if (!title) fatalErrors.push('RoadmapAskAiDiagramItem is missing a non-empty title.');
      if (!stepsRes.success) {
        fatalErrors.push('RoadmapAskAiDiagramItem must have 3 to 6 valid steps with non-empty labels.');
      }
      if (itemId && title && stepsRes.success) {
        itemsById[itemId] = {
          kind: 'diagram',
          itemId,
          payload: { itemId, title, steps: stepsRes.data, caption },
        };
      }
    } else if (item.typeName === 'RoadmapAskAiCodeItem') {
      const itemId = registerId(asNonEmpty(props.itemId), 'RoadmapAskAiCodeItem');
      const code = asNonEmpty(props.code);
      const langRes = SupportedCodeLanguageSchema.safeParse(props.language);
      const caption = typeof props.caption === 'string' && props.caption.trim()
        ? props.caption.trim()
        : undefined;

      if (!code) fatalErrors.push('RoadmapAskAiCodeItem is missing non-empty code.');
      if (!langRes.success) {
        fatalErrors.push('RoadmapAskAiCodeItem has an unsupported or missing language.');
      }
      if (itemId && code && langRes.success) {
        itemsById[itemId] = {
          kind: 'code',
          itemId,
          payload: { itemId, code, language: langRes.data, caption },
        };
      }
    } else if (item.typeName === 'RoadmapAskAiPracticeItem') {
      const itemId = registerId(asNonEmpty(props.itemId), 'RoadmapAskAiPracticeItem');
      const title = asNonEmpty(props.title);
      const difficulty = typeof props.difficulty === 'string' && props.difficulty.trim()
        ? props.difficulty.trim()
        : undefined;
      const questionsRes = QuizQuestionsArraySchema.safeParse(props.questions);

      if (!title) fatalErrors.push('RoadmapAskAiPracticeItem is missing a non-empty title.');
      if (!questionsRes.success) {
        fatalErrors.push(
          'RoadmapAskAiPracticeItem must have 4 to 5 valid unique questions with 4 options, integer correctIndex 0..3, and non-empty explanations.',
        );
      }
      if (itemId && title && questionsRes.success) {
        itemsById[itemId] = {
          kind: 'quiz',
          itemId,
          payload: { itemId, title, difficulty, questions: questionsRes.data },
        };
      }
    } else {
      fatalErrors.push(
        `Disallowed component "${String(item.typeName ?? 'unknown')}" inside RoadmapAskAiResponseBlock.`,
      );
    }
  }

  if (!hasConceptItem) {
    fatalErrors.push('RoadmapAskAiResponseBlock must include at least one valid RoadmapAskAiConceptItem.');
  }

  return {
    isValid: fatalErrors.length === 0 && hasConceptItem,
    hasConceptItem,
    itemsById,
    fatalErrors,
    warnings,
  };
}

export function validateSkillGapResponse(raw: string): SkillGapValidationResult {
  const { root, fatalErrors, warnings } = parseWithBaseChecks(raw);
  if (!root || root.typeName !== 'OpenUIWrapper') {
    return { isValid: false, skills: [], fatalErrors, warnings };
  }

  const children = Array.isArray(root.props?.children) ? root.props.children : [];
  if (children.length !== 1) {
    fatalErrors.push('Skill Gap response must contain exactly one SkillGapAssessmentCard.');
  }

  const card = children[0] as ParsedElement | undefined;
  if (!card || card.typeName !== 'SkillGapAssessmentCard') {
    fatalErrors.push('Skill Gap child must be SkillGapAssessmentCard.');
    return { isValid: false, skills: [], fatalErrors, warnings };
  }

  const roleTitle = asNonEmpty(card.props?.roleTitle);
  const detectedLevel = asNonEmpty(card.props?.detectedLevel);
  const skillsRes = SkillGapItemsArraySchema.safeParse(card.props?.skills);

  if (!roleTitle) fatalErrors.push('SkillGapAssessmentCard is missing roleTitle.');
  if (!detectedLevel) fatalErrors.push('SkillGapAssessmentCard is missing detectedLevel.');
  if (!skillsRes.success) {
    fatalErrors.push('SkillGapAssessmentCard must have 4 to 8 unique skills with non-empty fields.');
  }

  return {
    isValid: fatalErrors.length === 0,
    roleTitle: roleTitle ?? undefined,
    detectedLevel: detectedLevel ?? undefined,
    skills: skillsRes.success ? skillsRes.data : [],
    fatalErrors,
    warnings,
  };
}

export function validateRoadmapResponse(raw: string): RoadmapValidationResult {
  const { root, fatalErrors, warnings } = parseWithBaseChecks(raw);
  const tracks: RoadmapResponse[] = [];

  if (!root || root.typeName !== 'OpenUIWrapper') {
    return { isValid: false, tracks: [], fatalErrors, warnings };
  }

  const children = Array.isArray(root.props?.children) ? root.props.children : [];
  if (children.length === 0) {
    fatalErrors.push('Roadmap response must contain at least one RoadmapTrack.');
  }

  const seenTrackIds = new Set<string>();
  const seenTaskIds = new Set<string>();
  const seenSubtaskIds = new Set<string>();

  for (const child of children) {
    if (!child || typeof child !== 'object') {
      fatalErrors.push('Invalid non-object track entry.');
      continue;
    }
    const trackEl = child as ParsedElement;
    if (trackEl.typeName !== 'RoadmapTrack' || !trackEl.props) {
      fatalErrors.push(`Disallowed component "${String(trackEl.typeName ?? 'unknown')}" in Roadmap response.`);
      continue;
    }

    const trackId = asNonEmpty(trackEl.props.id);
    const trackTitle = asNonEmpty(trackEl.props.title);
    const trackDesc = asNonEmpty(trackEl.props.description);

    if (!trackId) fatalErrors.push('RoadmapTrack is missing a non-empty id.');
    else if (seenTrackIds.has(trackId)) fatalErrors.push(`Duplicate track id "${trackId}".`);
    else seenTrackIds.add(trackId);

    if (!trackTitle) fatalErrors.push('RoadmapTrack is missing a non-empty title.');
    if (!trackDesc) fatalErrors.push('RoadmapTrack is missing a non-empty description.');

    const rawTasks = Array.isArray(trackEl.props.tasks) ? trackEl.props.tasks : [];
    if (rawTasks.length < 3 || rawTasks.length > 6) {
      fatalErrors.push(`RoadmapTrack "${trackTitle ?? trackId ?? '?'}" must have 3 to 6 RoadmapTask items.`);
    }

    const tasks: RoadmapTaskData[] = [];
    for (const rawTask of rawTasks) {
      if (!rawTask || typeof rawTask !== 'object') {
        fatalErrors.push('Invalid non-object task inside RoadmapTrack.');
        continue;
      }
      const taskEl = rawTask as ParsedElement;
      if (taskEl.typeName !== 'RoadmapTask' || !taskEl.props) {
        fatalErrors.push(`Disallowed child "${String(taskEl.typeName ?? 'unknown')}" inside RoadmapTrack.`);
        continue;
      }

      const taskId = asNonEmpty(taskEl.props.id);
      const taskTitle = asNonEmpty(taskEl.props.title);
      const tag = asNonEmpty(taskEl.props.tag);
      const category = asNonEmpty(taskEl.props.category);

      if (!taskId) fatalErrors.push('RoadmapTask is missing a non-empty id.');
      else if (seenTaskIds.has(taskId)) fatalErrors.push(`Duplicate task id "${taskId}".`);
      else seenTaskIds.add(taskId);

      if (!taskTitle) fatalErrors.push('RoadmapTask is missing a non-empty title.');
      if (!tag) fatalErrors.push(`RoadmapTask "${taskId ?? '?'}" is missing a non-empty tag.`);
      if (!category) fatalErrors.push(`RoadmapTask "${taskId ?? '?'}" is missing a non-empty category.`);

      const rawSubtasks = Array.isArray(taskEl.props.subtasks) ? taskEl.props.subtasks : [];
      if (rawSubtasks.length < 2 || rawSubtasks.length > 4) {
        fatalErrors.push(`RoadmapTask "${taskTitle ?? taskId ?? '?'}" must have 2 to 4 subtasks.`);
      }

      const subtasks: RoadmapSubtaskData[] = [];
      for (const rawSub of rawSubtasks) {
        if (!rawSub || typeof rawSub !== 'object') {
          fatalErrors.push('Invalid non-object subtask.');
          continue;
        }
        const subObj = rawSub as Record<string, unknown>;
        const subId = asNonEmpty(subObj.id);
        const subTitle = asNonEmpty(subObj.title);
        if (!subId) fatalErrors.push('Subtask is missing a non-empty id.');
        else if (seenSubtaskIds.has(subId)) {
          fatalErrors.push(`Duplicate subtask id "${subId}" across roadmap.`);
        } else {
          seenSubtaskIds.add(subId);
        }
        if (!subTitle) fatalErrors.push(`Subtask "${subId ?? '?'}" is missing a non-empty title.`);
        if (subId && subTitle) {
          subtasks.push({ id: subId, title: subTitle, completed: false });
        }
      }

      if (taskId && taskTitle && category) {
        const resources = sanitizeTaskResources(taskEl.props.resources);
        tasks.push({
          id: taskId,
          title: taskTitle,
          tag: tag ?? undefined,
          category,
          ...(resources ? { resources } : {}),
          subtasks,
          progressPercentage: 0,
          status: 'pending',
        });
      }
    }

    if (trackId && trackTitle && trackDesc) {
      tracks.push({ id: trackId, title: trackTitle, description: trackDesc, tasks });
    }
  }

  return {
    isValid: fatalErrors.length === 0 && tracks.length > 0,
    tracks: fatalErrors.length === 0 ? tracks : [],
    fatalErrors,
    warnings,
  };
}

export function validateQuizResponse(raw: string): QuizValidationResult {
  const { root, fatalErrors, warnings } = parseWithBaseChecks(raw);
  if (!root || root.typeName !== 'OpenUIWrapper') {
    return { isValid: false, questions: [], fatalErrors, warnings };
  }

  const children = Array.isArray(root.props?.children) ? root.props.children : [];
  if (children.length !== 1) {
    fatalErrors.push('Quiz response must contain exactly one RoadmapQuizCard.');
  }

  const card = children[0] as ParsedElement | undefined;
  if (!card || card.typeName !== 'RoadmapQuizCard') {
    fatalErrors.push('Quiz child must be RoadmapQuizCard.');
    return { isValid: false, questions: [], fatalErrors, warnings };
  }

  const title = asNonEmpty(card.props?.title);
  const difficulty = typeof card.props?.difficulty === 'string' && card.props.difficulty.trim()
    ? card.props.difficulty.trim()
    : undefined;
  const questionsRes = QuizQuestionsArraySchema.safeParse(card.props?.questions);

  if (!title) fatalErrors.push('RoadmapQuizCard is missing a non-empty title.');
  if (!questionsRes.success) {
    fatalErrors.push(
      'RoadmapQuizCard must have 4 to 5 valid unique questions with 4 options, integer correctIndex 0..3, and non-empty explanations.',
    );
  }

  return {
    isValid: fatalErrors.length === 0,
    title: title ?? undefined,
    difficulty,
    questions: questionsRes.success ? questionsRes.data : [],
    fatalErrors,
    warnings,
  };
}
