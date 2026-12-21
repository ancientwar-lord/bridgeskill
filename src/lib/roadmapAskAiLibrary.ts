import { bridgeSkillLibrary } from './openui';
import {
  validateRoadmapAskAiResponse,
  type CanonicalAskAiItem,
  type RoadmapAskAiValidationResult,
} from './openuiValidators';

export const ROADMAP_ASK_AI_SCHEMA_VERSION = 'v2-openui-roadmap-ask-ai';

export const roadmapAskAiLibrary = bridgeSkillLibrary;

export { validateRoadmapAskAiResponse };
export type { CanonicalAskAiItem, RoadmapAskAiValidationResult };
