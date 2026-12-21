import { z } from 'zod/v4';

export const SkillGapAssessmentLevelSchema = z.enum(['know', 'basic', 'missing']);
export type SkillGapAssessmentLevel = z.infer<typeof SkillGapAssessmentLevelSchema>;

export const NonEmptyStringSchema = z.string().trim().min(1);

export const QuizQuestionSchema = z.object({
  id: NonEmptyStringSchema.describe('Short unique slug, e.g. q1'),
  question: NonEmptyStringSchema.describe('Clear, practical technical question'),
  options: z
    .array(NonEmptyStringSchema)
    .length(4)
    .describe('Exactly 4 concise non-empty answer choices'),
  correctIndex: z
    .number()
    .int()
    .min(0)
    .max(3)
    .describe('0-based integer index of the correct choice (0, 1, 2, or 3)'),
  explanation: NonEmptyStringSchema.describe('1-2 sentence explanation of why the answer is correct'),
});

export type QuizQuestionData = z.infer<typeof QuizQuestionSchema>;

export function hasUniqueIds(items: ReadonlyArray<{ id: string }>): boolean {
  const seen = new Set<string>();
  for (const item of items) {
    const key = item.id.trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

export const QuizQuestionsArraySchema = z
  .array(QuizQuestionSchema)
  .min(4)
  .max(5)
  .refine(hasUniqueIds, { message: 'Question IDs must be unique and non-empty.' });

export const SkillGapItemSchema = z.object({
  id: NonEmptyStringSchema.describe('Short unique slug identifier, e.g. distributed-caching'),
  name: NonEmptyStringSchema.describe('Concise skill name, e.g. Distributed Caching & Redis'),
  category: NonEmptyStringSchema.describe('Skill domain tag, e.g. Backend, System Design, AI'),
});

export type SkillGapItemData = z.infer<typeof SkillGapItemSchema>;

export const SkillGapItemsArraySchema = z
  .array(SkillGapItemSchema)
  .min(4)
  .max(8)
  .refine(hasUniqueIds, { message: 'Skill IDs must be unique and non-empty.' });

export const DiagramStepSchema = z.object({
  label: NonEmptyStringSchema.describe('Short step label, e.g. Cache Lookup'),
  detail: z.string().trim().optional().describe('Optional concise detail for this step'),
});

export type DiagramStepData = z.infer<typeof DiagramStepSchema>;

export const DiagramStepsArraySchema = z
  .array(DiagramStepSchema)
  .min(3)
  .max(6)
  .describe('3 to 6 ordered diagram steps');

export const SUPPORTED_CODE_LANGUAGES = [
  'python',
  'typescript',
  'javascript',
  'tsx',
  'jsx',
  'sql',
  'bash',
  'shell',
  'json',
  'yaml',
  'go',
  'rust',
  'java',
  'cpp',
  'c',
  'csharp',
  'html',
  'css',
  'dockerfile',
  'graphql',
  'http',
  'text',
] as const;

export const SupportedCodeLanguageSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (val) => (SUPPORTED_CODE_LANGUAGES as readonly string[]).includes(val),
    { message: 'Unsupported code language.' },
  );

export const RoadmapSubtaskItemSchema = z.object({
  id: NonEmptyStringSchema.describe('Short unique subtask id, e.g. py-1'),
  title: NonEmptyStringSchema.describe('Concrete actionable subtask title'),
});

export const RoadmapSubtasksArraySchema = z
  .array(RoadmapSubtaskItemSchema)
  .min(2)
  .max(4)
  .refine(hasUniqueIds, { message: 'Subtask IDs within a task must be unique and non-empty.' });

export const RoadmapTaskResourcesSchema = z.object({
  articles: z
    .array(NonEmptyStringSchema)
    .max(3)
    .optional()
    .describe(
      '1 to 3 official documentation or authoritative engineering article URLs (https://...)',
    ),
  youtubeLinks: z
    .array(NonEmptyStringSchema)
    .max(2)
    .optional()
    .describe(
      'Optional direct YouTube video URLs (https://www.youtube.com/watch?v=... or https://youtu.be/...) for well-known technical talks only; never generic YouTube search links',
    ),
});
