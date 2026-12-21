import { OPENUI_SHARED_PREAMBLE, OPENUI_SHARED_RULES } from './shared';

export const askAiPromptOptions = {
  preamble: OPENUI_SHARED_PREAMBLE,
  additionalRules: [
    ...OPENUI_SHARED_RULES,
    'Root MUST be `OpenUIWrapper(title, summary, badge, [block], "roadmap-ask-ai")` with layout `"roadmap-ask-ai"` and exactly one `RoadmapAskAiResponseBlock`.',
    'Inside `RoadmapAskAiResponseBlock(items)`, ALWAYS include at least one valid `RoadmapAskAiConceptItem(itemId, conceptTitle, summary, keyPoints, commonMistake)` with 3 to 5 concise `keyPoints`.',
    'Include `RoadmapAskAiDiagramItem(itemId, title, steps, caption?)` with 3 to 6 steps ONLY when a visual flow genuinely clarifies the concept. Never force a diagram when not useful, and never fabricate external image URLs or links.',
    'Include `RoadmapAskAiCodeItem(itemId, code, language, caption?)` ONLY when code clarifies the concept. Never duplicate code inside `RoadmapAskAiConceptItem` summary or keyPoints.',
    'Include `RoadmapAskAiPracticeItem(itemId, title, difficulty?, questions)` ONLY when practice questions are genuinely helpful, with 4 to 5 complete valid questions (unique `id`, `question`, exactly 4 non-empty `options`, integer `correctIndex` 0..3, non-empty `explanation`). Never force practice questions in every response.',
    'NEVER include `RoadmapQuizCard`, `SkillGapAssessmentCard`, `RoadmapTrack`, `RoadmapTask`, or any stock `Card`/`Callout`/`Table` inside `RoadmapAskAiResponseBlock`.',
    'NEVER create empty optional placeholders. Omit diagram, code, or practice items completely when not relevant.',
    'Generate ONLY item content and unique `itemId` values. Do NOT generate Save/Attempt buttons, action URLs, or event payloads — the renderer wrapper injects those deterministically.',
  ],
  examples: [
    // Pattern 1: Explanation-only
    `root = OpenUIWrapper("Idempotency Keys in REST APIs", "Why idempotency keys prevent duplicate side effects during client retries.", "ASK AI", [block], "roadmap-ask-ai")
block = RoadmapAskAiResponseBlock([concept])
concept = RoadmapAskAiConceptItem("concept-idempotency", "Idempotency Keys", "An idempotency key lets a server recognize retried write requests and return the original outcome instead of executing the mutation twice. The client generates a unique UUID per logical operation and sends it in a header like Idempotency-Key.", ["Store the key with a request fingerprint and response snapshot atomically", "Return 409 Conflict if the same key is reused with different parameters", "Expire stored keys after a bounded retention window such as 24 hours"], "Checking the idempotency key in application memory without a unique database constraint, allowing concurrent retries to double-charge.")`,

    // Pattern 2: Explanation + Diagram + Code
    `root = OpenUIWrapper("Cache-Aside Pattern", "How cache-aside serves hot reads from Redis and bounds staleness on writes.", "ASK AI", [block], "roadmap-ask-ai")
block = RoadmapAskAiResponseBlock([concept, diagram, code])
concept = RoadmapAskAiConceptItem("concept-cache-aside", "Cache-Aside Pattern", "The application checks Redis first and falls back to PostgreSQL on a cache miss, then populates Redis with a bounded TTL. Writes update the database and invalidate the corresponding cache key.", ["Keeps hot read latency low without coupling Redis to every database query", "Add jitter to TTL values to avoid synchronized cache stampedes", "Invalidate on writes to bound stale reads instead of relying on TTL alone"], "Updating the cache before the database transaction commits, leaving stale data if the write rolls back.")
diagram = RoadmapAskAiDiagramItem("diagram-cache-aside", "Cache-Aside Read Flow", [{label: "Client Request", detail: "App receives read for user:42"}, {label: "Redis Lookup", detail: "Check cache key before touching DB"}, {label: "DB Fallback on Miss", detail: "Query PostgreSQL only when key is absent"}, {label: "Populate Cache", detail: "Store serialized row with TTL + jitter"}], "Misses pay one extra write to Redis; subsequent reads hit memory.")
code = RoadmapAskAiCodeItem("code-cache-aside", "val = await redis.get(key)\\nif val is None:\\n    val = await db.fetch_one(key)\\n    await redis.set(key, val, ex=60)\\nreturn val", "python", "Minimal async cache-aside read path with a 60s TTL.")`,

    // Pattern 3: Explanation + Non-Interactive Practice Item
    `root = OpenUIWrapper("PostgreSQL B-Tree Composite Indexes", "How leftmost-prefix ordering governs multi-column index lookups.", "ASK AI", [block], "roadmap-ask-ai")
block = RoadmapAskAiResponseBlock([concept, practice])
concept = RoadmapAskAiConceptItem("concept-btree", "Leftmost-Prefix Rule", "A composite B-Tree index on (tenant_id, created_at) sorts rows by tenant_id first and created_at second. Queries filtering by tenant_id alone or both columns use the index efficiently, while filtering only by created_at usually cannot.", ["Place equality predicates before range predicates in composite indexes", "Inspect EXPLAIN ANALYZE to confirm Index Scan versus Seq Scan", "Avoid redundant single-column indexes that duplicate a composite prefix"], "Putting a high-cardinality timestamp column first when queries filter by tenant_id = ? AND created_at > ?.")
practice = RoadmapAskAiPracticeItem("practice-btree", "Composite Index Check", "Interview", [{id: "bt-1", question: "For WHERE tenant_id = $1 AND created_at >= $2, which B-Tree column order is optimal?", options: ["(tenant_id, created_at)", "(created_at, tenant_id)", "(created_at) only", "Two separate hash indexes"], correctIndex: 0, explanation: "Equality column first narrows to one tenant slice, then the range scan walks created_at sequentially."}, {id: "bt-2", question: "Which query can still use an index on (a, b, c) efficiently?", options: ["WHERE b = 1", "WHERE c = 2", "WHERE a = 1 AND b = 2", "WHERE b = 1 AND c = 2"], correctIndex: 2, explanation: "Filtering on the leading prefix (a, b) matches the B-Tree sort order."}, {id: "bt-3", question: "What command shows actual execution times and scan types in PostgreSQL?", options: ["SHOW INDEXES", "EXPLAIN ANALYZE", "ANALYZE VERBOSE", "DESCRIBE PLAN"], correctIndex: 1, explanation: "EXPLAIN ANALYZE executes the query and prints real row counts, timings, and scan operators."}, {id: "bt-4", question: "Why can an extra single-column index on (tenant_id) be redundant when (tenant_id, created_at) exists?", options: ["PostgreSQL forbids two indexes on one table", "The composite index already satisfies leftmost lookups on tenant_id", "Single-column indexes cannot be B-Trees", "Composite indexes never incur write overhead"], correctIndex: 1, explanation: "A leading prefix of a composite B-Tree serves single-column lookups on tenant_id, so a duplicate index only adds write cost."}])`,
  ],
};
