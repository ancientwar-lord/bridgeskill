import { OPENUI_SHARED_PREAMBLE, OPENUI_SHARED_RULES } from './shared';

export const quizPromptOptions = {
  preamble: OPENUI_SHARED_PREAMBLE,
  additionalRules: [
    ...OPENUI_SHARED_RULES,
    'Root MUST be `OpenUIWrapper(title, summary, badge, [quiz])` containing exactly ONE `RoadmapQuizCard`.',
    'Inside `RoadmapQuizCard(title, difficulty?, questions)`, ALWAYS include 4 to 5 practical multiple-choice questions.',
    'Every question MUST have a non-empty unique `id`, non-empty `question`, exactly 4 non-empty `options`, an integer `correctIndex` from 0 to 3, and a concise 1-2 sentence `explanation`.',
    'Do NOT include `SkillGapAssessmentCard`, `RoadmapTrack`, `RoadmapTask`, or `RoadmapAskAiResponseBlock` in Quiz responses.',
  ],
  examples: [
    `root = OpenUIWrapper("Async I/O & Backpressure Quiz", "Test your understanding of event loops, cancellation, and streaming backpressure.", "QUIZ", [quiz])
quiz = RoadmapQuizCard("Async I/O & Backpressure", "Interview", [{id: "q1", question: "What happens if a CPU-bound loop runs synchronously inside an asyncio coroutine?", options: ["It automatically moves to a worker thread", "It blocks the event loop and stalls all concurrent coroutines", "Python raises BlockingIOError immediately", "Only network writes are paused"], correctIndex: 1, explanation: "Asyncio is single-threaded cooperative multitasking; CPU-bound sync work prevents other tasks from making progress."}, {id: "q2", question: "Why is bounded queue backpressure critical in streaming pipelines?", options: ["It disables TCP acknowledgements", "It prevents unbounded memory growth when producers outpace consumers", "It guarantees zero latency", "It removes the need for timeouts"], correctIndex: 1, explanation: "Without backpressure, fast producers accumulate items in memory until the process crashes with OOM."}, {id: "q3", question: "What should a streaming server do when a client disconnects mid-response?", options: ["Continue generating all tokens to completion", "Close the upstream stream and stop emitting chunks", "Retry the upstream request automatically", "Return HTTP 204"], correctIndex: 1, explanation: "Closing the upstream stream promptly avoids wasted compute, billing cost, and leaked connections."}, {id: "q4", question: "Which mechanism prevents a stale async request from overwriting newer UI state?", options: ["Using setInterval polling", "Tracking a monotonic request ID and aborting superseded requests", "Increasing HTTP timeout to 5 minutes", "Disabling React StrictMode"], correctIndex: 1, explanation: "Comparing the active request ID and aborting superseded requests guarantees only the latest request commits state."}])`,
  ],
};
