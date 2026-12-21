import { defineComponent } from '@openuidev/react-lang';
import { z } from 'zod/v4';
import {
  DiagramStepsArraySchema,
  NonEmptyStringSchema,
  QuizQuestionsArraySchema,
  SupportedCodeLanguageSchema,
} from './schemas';
import { RoadmapAskAiConceptView } from './views/RoadmapAskAiConceptView';
import { RoadmapAskAiDiagramView } from './views/RoadmapAskAiDiagramView';
import { RoadmapAskAiCodeView } from './views/RoadmapAskAiCodeView';
import { RoadmapAskAiPracticeView } from './views/RoadmapAskAiPracticeView';
import { RoadmapAskAiSaveToolbar } from './views/RoadmapAskAiSaveToolbar';

export const RoadmapAskAiConceptItem = defineComponent({
  name: 'RoadmapAskAiConceptItem',
  description:
    'Required structured engineering concept explanation item for a selected roadmap task or subtask.',
  props: z.object({
    itemId: NonEmptyStringSchema.describe('Unique non-empty item slug within this response, e.g. concept-1'),
    conceptTitle: NonEmptyStringSchema.describe('Short title of the technical concept'),
    summary: NonEmptyStringSchema.describe('Simple 2 to 3 sentence mental model explanation'),
    keyPoints: z
      .array(NonEmptyStringSchema)
      .min(3)
      .max(5)
      .describe('3 to 5 concise high-signal key takeaways'),
    commonMistake: NonEmptyStringSchema.describe('Most common bug or interview trap to avoid'),
  }),
  component: ({ props }) => (
    <RoadmapAskAiConceptView
      conceptTitle={props.conceptTitle}
      summary={props.summary}
      keyPoints={props.keyPoints ?? []}
      commonMistake={props.commonMistake}
      headerAction={<RoadmapAskAiSaveToolbar itemId={props.itemId} saveLabel="Save to Prep" />}
    />
  ),
});

export const RoadmapAskAiDiagramItem = defineComponent({
  name: 'RoadmapAskAiDiagramItem',
  description:
    'Optional inline step-flow visual diagram item (3 to 6 steps). Include only when a visual flow genuinely clarifies the concept.',
  props: z.object({
    itemId: NonEmptyStringSchema.describe('Unique non-empty item slug within this response, e.g. diagram-1'),
    title: NonEmptyStringSchema.describe('Concise diagram title'),
    steps: DiagramStepsArraySchema,
    caption: z.string().trim().optional().describe('Optional short takeaway caption'),
  }),
  component: ({ props }) => (
    <RoadmapAskAiDiagramView
      title={props.title}
      steps={props.steps ?? []}
      caption={props.caption}
      headerAction={<RoadmapAskAiSaveToolbar itemId={props.itemId} saveLabel="Save to Prep" />}
    />
  ),
});

export const RoadmapAskAiCodeItem = defineComponent({
  name: 'RoadmapAskAiCodeItem',
  description:
    'Optional inline code example item. Include only when code clarifies the concept; never duplicate code in the concept summary.',
  props: z.object({
    itemId: NonEmptyStringSchema.describe('Unique non-empty item slug within this response, e.g. code-1'),
    code: NonEmptyStringSchema.describe('Concise, practical code snippet'),
    language: SupportedCodeLanguageSchema.describe(
      'Supported lowercase language identifier, e.g. python, typescript, sql',
    ),
    caption: z.string().trim().optional().describe('Optional 1-sentence note about the code'),
  }),
  component: ({ props }) => (
    <RoadmapAskAiCodeView
      code={props.code}
      language={props.language}
      caption={props.caption}
      headerAction={<RoadmapAskAiSaveToolbar itemId={props.itemId} saveLabel="Save to Prep" />}
    />
  ),
});

export const RoadmapAskAiPracticeItem = defineComponent({
  name: 'RoadmapAskAiPracticeItem',
  description:
    'Optional non-interactive practice questions item with 4 to 5 complete quiz-shaped questions. Initially shows only question text with Attempt as quiz and Save quiz for later actions.',
  props: z.object({
    itemId: NonEmptyStringSchema.describe('Unique non-empty item slug within this response, e.g. practice-1'),
    title: NonEmptyStringSchema.describe('Practice set heading'),
    difficulty: z.string().trim().optional().describe('Optional difficulty label, e.g. Practical or Interview'),
    questions: QuizQuestionsArraySchema.describe(
      '4 to 5 complete questions (id, question, 4 options, integer correctIndex 0..3, explanation)',
    ),
  }),
  component: ({ props }) => (
    <RoadmapAskAiPracticeView
      title={props.title}
      difficulty={props.difficulty}
      questions={props.questions ?? []}
      headerAction={
        <RoadmapAskAiSaveToolbar itemId={props.itemId} saveLabel="Save quiz for later" showAttempt />
      }
    />
  ),
});

export const RoadmapAskAiResponseBlock = defineComponent({
  name: 'RoadmapAskAiResponseBlock',
  description:
    'Ordered response container for a selected roadmap task or subtask. Must include at least one RoadmapAskAiConceptItem and only relevant optional diagram, code, or practice items. Direct RoadmapQuizCard is forbidden.',
  props: z.object({
    items: z
      .array(
        z.union([
          RoadmapAskAiConceptItem.ref,
          RoadmapAskAiDiagramItem.ref,
          RoadmapAskAiCodeItem.ref,
          RoadmapAskAiPracticeItem.ref,
        ]),
      )
      .min(1)
      .describe('Ordered Roadmap Ask AI items (at least one RoadmapAskAiConceptItem)'),
  }),
  component: ({ props, renderNode }) => (
    <div className="space-y-5">{renderNode(props.items)}</div>
  ),
});
