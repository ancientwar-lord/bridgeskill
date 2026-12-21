import { defineComponent } from '@openuidev/react-lang';
import { z } from 'zod/v4';
import { NonEmptyStringSchema, QuizQuestionsArraySchema } from './schemas';
import { RoadmapQuizView } from './views/RoadmapQuizView';

export const RoadmapQuizCard = defineComponent({
  name: 'RoadmapQuizCard',
  description:
    'Interactive multiple-choice quiz card with 4 to 5 questions for the explicit Quiz button.',
  props: z.object({
    title: NonEmptyStringSchema.describe('Quiz heading, e.g. Agent Fundamentals Quick Quiz'),
    difficulty: z.string().trim().optional().describe('Short label like Practical or Interview'),
    questions: QuizQuestionsArraySchema.describe('4 to 5 unique multiple-choice questions'),
  }),
  component: ({ props }) => (
    <RoadmapQuizView
      title={props.title}
      difficulty={props.difficulty}
      questions={props.questions ?? []}
    />
  ),
});
