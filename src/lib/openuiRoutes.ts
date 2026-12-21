/**
 * Central typed frontend endpoint selector for BridgeSkill's 4 dedicated OpenUI routes.
 * Frontend selects the endpoint via this map; backend NEVER trusts a mode/prompt from request body.
 */
export const OPENUI_ROUTES = {
  askAi: '/api/roadmap/ask-ai',
  quiz: '/api/roadmap/quiz',
  skillGap: '/api/roadmap/onboarding/skill-gap',
  generateRoadmap: '/api/roadmap/onboarding/generate-roadmap',
} as const;
