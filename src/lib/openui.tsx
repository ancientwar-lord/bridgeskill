import { createLibrary, createParser, defineComponent } from '@openuidev/react-lang';
import { z } from 'zod/v4';
import { SkillGapAssessmentCard } from '../components/openui/SkillGapAssessmentCard';
import { RoadmapQuizCard } from '../components/openui/RoadmapQuizCard';
import { RoadmapTask, RoadmapTrack } from '../components/openui/RoadmapTrackCards';
import {
  RoadmapAskAiCodeItem,
  RoadmapAskAiConceptItem,
  RoadmapAskAiDiagramItem,
  RoadmapAskAiPracticeItem,
  RoadmapAskAiResponseBlock,
} from '../components/openui/RoadmapAskAiItems';
import { NonEmptyStringSchema, type SkillGapAssessmentLevel } from '../components/openui/schemas';
import { parseRoadmapsPreviewFromOpenUI } from './openuiRoadmapParser';
import type { RoadmapResponse } from './api';

export type { SkillGapAssessmentLevel };

export const OpenUIWrapper = defineComponent({
  name: 'OpenUIWrapper',
  description: 'Shared root container for every BridgeSkill OpenUI response',
  props: z.object({
    title: NonEmptyStringSchema.describe('Clear headline for the generated view'),
    summary: NonEmptyStringSchema.describe('1-2 sentence executive takeaway'),
    badge: z.string().trim().optional().describe('Short uppercase tag, e.g. ASK AI, SKILL GAP, ROADMAP, QUIZ'),
    children: z
      .array(
        z.union([
          SkillGapAssessmentCard.ref,
          RoadmapQuizCard.ref,
          RoadmapTrack.ref,
          RoadmapAskAiResponseBlock.ref,
        ]),
      )
      .min(1)
      .describe('Child UI blocks composed inside this wrapper'),
    layout: z
      .enum(['default', 'roadmap-ask-ai'])
      .optional()
      .describe('Layout mode: use "roadmap-ask-ai" for Roadmap Ask AI responses'),
  }),
  component: ({ props, renderNode }) => (
    <div
      data-openui-layout={props.layout ?? 'default'}
      className="space-y-4"
    >
      {renderNode(props.children)}
    </div>
  ),
});

export const BRIDGE_SKILL_COMPONENT_NAMES = [
  'OpenUIWrapper',
  'SkillGapAssessmentCard',
  'RoadmapQuizCard',
  'RoadmapTrack',
  'RoadmapTask',
  'RoadmapAskAiResponseBlock',
  'RoadmapAskAiConceptItem',
  'RoadmapAskAiDiagramItem',
  'RoadmapAskAiCodeItem',
  'RoadmapAskAiPracticeItem',
] as const;

export const bridgeSkillLibrary = createLibrary({
  root: 'OpenUIWrapper',
  components: [
    OpenUIWrapper,
    SkillGapAssessmentCard,
    RoadmapQuizCard,
    RoadmapTrack,
    RoadmapTask,
    RoadmapAskAiResponseBlock,
    RoadmapAskAiConceptItem,
    RoadmapAskAiDiagramItem,
    RoadmapAskAiCodeItem,
    RoadmapAskAiPracticeItem,
  ],
});

export const bridgeSkillParser = createParser(
  bridgeSkillLibrary.toJSONSchema(),
  bridgeSkillLibrary.root,
);

export function extractRoadmapsFromOpenUI(rawText: string): RoadmapResponse[] {
  return parseRoadmapsPreviewFromOpenUI(bridgeSkillParser, rawText);
}
