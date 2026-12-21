import { z } from 'zod/v4';
import {
  DiagramStepsArraySchema,
  NonEmptyStringSchema,
  QuizQuestionsArraySchema,
  SupportedCodeLanguageSchema,
} from '../components/openui/schemas';
import {
  CanonicalHackathonSchema,
  CanonicalJobSchema,
  CanonicalQuestionSchema,
  SkillDemandItemSchema,
} from './recommendationsSchemas';

export const PREP_STORAGE_KEY = 'bridgeskill_prep_items';
export const PREP_SCHEMA_VERSION = 'v1-prep-items';

const PrepConceptPayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  conceptTitle: NonEmptyStringSchema,
  summary: NonEmptyStringSchema,
  keyPoints: z.array(NonEmptyStringSchema).min(3).max(5),
  commonMistake: NonEmptyStringSchema,
});

const PrepDiagramPayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  title: NonEmptyStringSchema,
  steps: DiagramStepsArraySchema,
  caption: z.string().trim().optional(),
});

const PrepCodePayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  code: NonEmptyStringSchema,
  language: SupportedCodeLanguageSchema,
  caption: z.string().trim().optional(),
});

const PrepQuizPayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  title: NonEmptyStringSchema,
  difficulty: z.string().trim().optional(),
  questions: QuizQuestionsArraySchema,
});

const PrepBaseMetaSchema = z.object({
  saveId: NonEmptyStringSchema,
  schemaVersion: z.literal(PREP_SCHEMA_VERSION),
  roadmapId: NonEmptyStringSchema,
  targetType: z.enum(['task', 'subtask']),
  targetItemId: NonEmptyStringSchema,
  sourceTitle: NonEmptyStringSchema,
  savedAt: NonEmptyStringSchema,
});

const PrepHackathonsPayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  hackathons: z.array(CanonicalHackathonSchema).min(1),
});

const PrepInterviewsPayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  questions: z.array(CanonicalQuestionSchema).min(1),
});

const PrepJobsPayloadSchema = z.object({
  itemId: NonEmptyStringSchema,
  jobs: z.array(CanonicalJobSchema).min(1),
  skillDemand: z.array(SkillDemandItemSchema).default([]),
  sampleSize: z.number().default(0),
  fetchedAt: z.string().optional(),
});

export const StoredPrepItemSchema = z.discriminatedUnion('kind', [
  PrepBaseMetaSchema.extend({
    kind: z.literal('concept'),
    payload: PrepConceptPayloadSchema,
  }),
  PrepBaseMetaSchema.extend({
    kind: z.literal('diagram'),
    payload: PrepDiagramPayloadSchema,
  }),
  PrepBaseMetaSchema.extend({
    kind: z.literal('code'),
    payload: PrepCodePayloadSchema,
  }),
  PrepBaseMetaSchema.extend({
    kind: z.literal('quiz'),
    payload: PrepQuizPayloadSchema,
  }),
  PrepBaseMetaSchema.extend({
    kind: z.literal('hackathons'),
    payload: PrepHackathonsPayloadSchema,
  }),
  PrepBaseMetaSchema.extend({
    kind: z.literal('interviews'),
    payload: PrepInterviewsPayloadSchema,
  }),
  PrepBaseMetaSchema.extend({
    kind: z.literal('jobs'),
    payload: PrepJobsPayloadSchema,
  }),
]);

export type StoredPrepItem = z.infer<typeof StoredPrepItemSchema>;
export type PrepItemKind = StoredPrepItem['kind'];

export interface PrepStorageLoadResult {
  items: StoredPrepItem[];
  error: string | null;
}

export interface PrepStorageWriteResult {
  ok: boolean;
  items: StoredPrepItem[];
  error: string | null;
}

export function buildPrepSaveId(params: {
  roadmapId: string;
  targetType: 'task' | 'subtask';
  targetItemId: string;
  kind: PrepItemKind;
  itemId: string;
}): string {
  return [
    encodeURIComponent(params.roadmapId.trim()),
    params.targetType,
    encodeURIComponent(params.targetItemId.trim()),
    params.kind,
    encodeURIComponent(params.itemId.trim()),
  ].join('::');
}

export function loadStoredPrepItems(): PrepStorageLoadResult {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { items: [], error: null };
  }
  try {
    const raw = window.localStorage.getItem(PREP_STORAGE_KEY);
    if (!raw) return { items: [], error: null };

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        items: [],
        error: 'Saved Prep storage was malformed and could not be read.',
      };
    }

    const validItems: StoredPrepItem[] = [];
    let hadInvalid = false;
    for (const entry of parsed) {
      const checked = StoredPrepItemSchema.safeParse(entry);
      if (checked.success) {
        validItems.push(checked.data);
      } else {
        hadInvalid = true;
      }
    }

    return {
      items: validItems,
      error: hadInvalid && validItems.length === 0
        ? 'Some saved Prep items had an unsupported schema version and were skipped.'
        : null,
    };
  } catch {
    return {
      items: [],
      error: 'Could not read saved Prep items from browser storage.',
    };
  }
}

function persistPrepItems(items: StoredPrepItem[]): PrepStorageWriteResult {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, items, error: 'Browser storage is unavailable.' };
  }
  try {
    window.localStorage.setItem(PREP_STORAGE_KEY, JSON.stringify(items));
    return { ok: true, items, error: null };
  } catch {
    return {
      ok: false,
      items,
      error: 'Failed to save item to browser storage (storage full or blocked).',
    };
  }
}


export function upsertStoredPrepItem(
  candidate: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>,
): PrepStorageWriteResult {
  const saveId = buildPrepSaveId({
    roadmapId: candidate.roadmapId,
    targetType: candidate.targetType,
    targetItemId: candidate.targetItemId,
    kind: candidate.kind,
    itemId: candidate.payload.itemId,
  });

  const fullItem = {
    ...candidate,
    saveId,
    schemaVersion: PREP_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  };

  const validated = StoredPrepItemSchema.safeParse(fullItem);
  if (!validated.success) {
    const existing = loadStoredPrepItems().items;
    return {
      ok: false,
      items: existing,
      error: 'Cannot save invalid Prep item payload.',
    };
  }

  const existing = loadStoredPrepItems().items;
  const idx = existing.findIndex((item) => item.saveId === saveId);
  const next =
    idx >= 0
      ? existing.map((item, i) => (i === idx ? validated.data : item))
      : [validated.data, ...existing];

  return persistPrepItems(next);
}

export function removeStoredPrepItem(saveId: string): PrepStorageWriteResult {
  const existing = loadStoredPrepItems().items;
  const next = existing.filter((item) => item.saveId !== saveId);
  return persistPrepItems(next);
}
