import { defineComponent } from '@openuidev/react-lang';
import { z } from 'zod/v4';
import { NonEmptyStringSchema, SkillGapItemsArraySchema } from './schemas';
import { SkillGapAssessmentView } from './views/SkillGapAssessmentView';

export const SkillGapAssessmentCard = defineComponent({
  name: 'SkillGapAssessmentCard',
  description:
    'Interactive skill gap self-assessment card for a target career goal. Renders 4 to 8 unique core skills so the user can mark each skill as Know or Basic (or leave unmarked if unknown).',
  props: z.object({
    roleTitle: NonEmptyStringSchema.describe('Target role or career goal title'),
    detectedLevel: NonEmptyStringSchema.describe(
      'Starting level explicitly stated by the user, or Unspecified',
    ),
    instructions: z
      .string()
      .trim()
      .optional()
      .describe('Short 1-sentence guidance telling the user to rate each skill honestly'),
    skills: SkillGapItemsArraySchema.describe('4 to 8 unique concrete skills relevant to the goal'),
  }),
  component: ({ props }) => (
    <SkillGapAssessmentView
      roleTitle={props.roleTitle}
      detectedLevel={props.detectedLevel}
      skills={props.skills ?? []}
    />
  ),
});
