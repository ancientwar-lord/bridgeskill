import { OPENUI_SHARED_PREAMBLE, OPENUI_SHARED_RULES } from './shared';

export const skillGapPromptOptions = {
  preamble: OPENUI_SHARED_PREAMBLE,
  additionalRules: [
    ...OPENUI_SHARED_RULES,
    'Root MUST be `OpenUIWrapper(title, summary, badge, [check])` containing exactly ONE `SkillGapAssessmentCard`.',
    'Include 4 to 8 concrete, role-specific skills in `SkillGapAssessmentCard(roleTitle, detectedLevel, instructions, skills)`.',
    'Every skill MUST have a non-empty unique `id`, non-empty `name`, and non-empty `category`.',
    'Do NOT invent missing experience levels or deadlines. If the user did not state an experience level, set `detectedLevel` to `"Unspecified"`.',
    'Do NOT include `RoadmapTrack`, `RoadmapTask`, `RoadmapQuizCard`, or `RoadmapAskAiResponseBlock` in Skill Gap responses.',
  ],
  examples: [
    `root = OpenUIWrapper("Backend Distributed Systems Skill Gap", "Rate your current confidence across core backend pillars before generating your roadmap.", "SKILL GAP", [check])
check = SkillGapAssessmentCard("Backend & Distributed Systems Engineer", "Unspecified", "Mark each skill as Know, Basic, or leave unmarked if missing.", [{id: "async-io", name: "High-Concurrency & Async I/O", category: "Backend"}, {id: "postgres-indexing", name: "PostgreSQL Indexing & Query Plans", category: "Database"}, {id: "redis-caching", name: "Distributed Caching & Redis Patterns", category: "Caching"}, {id: "kafka-events", name: "Event-Driven Architecture (Kafka)", category: "Messaging"}, {id: "system-design", name: "Distributed System Design Tradeoffs", category: "Interview"}])`,
  ],
};
