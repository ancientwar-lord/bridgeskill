# BridgeSkill — Burn the Chat, Navigate the AI Shift

> **Built for the [Burn The Chat](https://www.burnthechat.com/) Hackathon — Application Track (+ Monid Live Web Intelligence)**
>
> Static roadmaps go stale overnight, and generic AI chatboxes bury developers in walls of markdown text. **BridgeSkill** replaces chat completely with **OpenUI generative interfaces** and **Monid live web intelligence** — turning a developer's career goal into an interactive skill-gap diagnosis, a multi-track visual learning map, structured visual study cards, interactive quizzes, and milestone-unlocked live jobs, hackathons, and Reddit interview questions.

---

## Live Demo & Video

- **Live Demo:** `[bridgeskill-hazel.vercel.app]`
- **Demo Video:** `[https://youtu.be/ehKSlhxjLbM?si=8mIvJRu06s0QQMxH]`

---

## How BridgeSkill "Burn The Chat"

Learning a new engineering role (e.g., *AI Engineer*, *Forward Deployed Engineer*, *Backend Systems Engineer*) through a traditional chatbot forces users to copy-paste prompts, scroll through 1,500-word markdown dumps, and trust hallucinated job links or outdated interview advice.

**BridgeSkill has zero chat bubbles.** Every AI and web-intelligence workflow renders directly as stateful, domain-specific UI:

| Traditional Chat Workflow | BridgeSkill Generative UI + Live Web Workflow |
| :--- | :--- |
| Back-and-forth text Q&A to guess user level | **Interactive `SkillGapAssessmentCard`** — 1-click `Know` / `Basic` / `Missing` baseline matrix |
| Bullet-list markdown syllabus | **Live-streamed Multi-Track `RoadmapTrack` & `RoadmapTask` Graph** — skips known basics, targets gaps, tracks progress on a custom cracked-ice-to-water canvas |
| Long text explanations | **Structured `RoadmapAskAiResponseBlock`** — typed Concept cards, step-by-step Architecture Diagrams, Code blocks, and Practice items individually savable to a **Prep Deck** |
| "Quiz me" text replies that reveal answers early | **Interactive `RoadmapQuizCard`** — stateful multiple-choice quiz with live scoring, explanations, and saved retakes |
| Hallucinated job trends, fake URLs, stale advice | **Monid-Powered Milestone Popups** — real job descriptions, deterministic `n/N` skill-demand counts, active hackathons, and verbatim Reddit interview questions |

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["React 19 + Vite + @openuidev/react-lang"]
    OB["Onboarding Goal & SkillGapAssessmentCard"]
    RM["Multi-Track Roadmap + Cracked-Ice WaterProgress"]
    AA["Ask AI Workbench & Quiz Dialogs"]
    MP["Milestone Popups: Interviews · Hackathons · Jobs"]
    PD["Local Prep Deck & Workspace Cache"]
  end

  subgraph Server["FastAPI (Python 3.13)"]
    OS["Mode-Locked OpenUI NDJSON Streamer"]
    SPEC["Compiled OpenUI Prompts + SHA-256 Manifest"]
    MC["Monid Direct Client (Allowlist + Inspect-Before-Run)"]
    NORM["Deterministic Normalizers, Skill Extractor & 6h Cache"]
  end

  subgraph External["External Intelligence"]
    NEB["Nebius OpenAI-Compatible LLM"]
    MON["Monid API (Crawl4AI · Litescrape · Search1API)"]
  end

  OB & AA & RM -->|Strict Zod Request| OS
  SPEC --> OS
  OS <-->|Streamed openui-lang NDJSON| NEB
  MP -->|Explicit 1-Click Refresh| MC
  MC <-->|/v1/inspect + /v1/run| MON
  MC --> NORM --> MP
  AA & MP -->|Save to Prep| PD
```

---

## Deep Dive 1: How We Use OpenUI (`@openuidev/react-lang`)

BridgeSkill uses `@openuidev/react-lang` (`defineComponent`, `createLibrary`, `createParser`) with **Zod v4** schemas to build a custom, strictly validated generative component library (`bridgeSkillLibrary`) rooted in `OpenUIWrapper`.

### 1. Custom Domain Component Library (`src/lib/openui.tsx`)
Instead of a generic chat renderer, every model token streams into one of **10 purpose-built OpenUI components**:
- **`OpenUIWrapper`** — Root layout container enforcing headline, executive summary, badge, and typed child composition.
- **`SkillGapAssessmentCard`** — Interactive pre-roadmap diagnostic where users rate 4–8 role-specific skills as `Know`, `Basic`, or `Missing`.
- **`RoadmapTrack` & `RoadmapTask`** — Multi-track curriculum nodes streamed line-by-line so tracks and tasks populate progressively on screen while the user watches.
- **`RoadmapAskAiResponseBlock`** — Composes rich visual study views from four typed sub-components:
  - **`RoadmapAskAiConceptItem`** — Core mental model, 3–5 high-signal invariants, and the #1 common interview trap.
  - **`RoadmapAskAiDiagramItem`** — Step-by-step system/execution flow diagram.
  - **`RoadmapAskAiCodeItem`** — Language-constrained, runnable implementation snippet.
  - **`RoadmapAskAiPracticeItem`** — Targeted micro-quiz attached to the concept.
- **`RoadmapQuizCard`** — Dedicated 4–5 question interactive quiz per roadmap task.

### 2. Compile-Time Prompt Generation & SHA-256 Spec Integrity
Rather than hand-writing fragile prompt rules, `npm run generate:openui` (`scripts/generate-openui-prompts.ts`) compiles the live `bridgeSkillLibrary` JSON schema into **four mode-locked system prompts** and a cryptographic manifest (`api/generated/openui/manifest.json`):

| OpenUI Mode | Backend Endpoint | Enforced Output Contract |
| :--- | :--- | :--- |
| **Skill Gap Diagnosis** | `POST /api/roadmap/onboarding/skill-gap` | `OpenUIWrapper` → `SkillGapAssessmentCard` (4–8 role-specific skills) |
| **Gap-Aware Roadmap** | `POST /api/roadmap/onboarding/generate-roadmap` | `OpenUIWrapper` → 2–4 `RoadmapTrack`s → `RoadmapTask`s personalized by `<USER_CONTEXT>` (`Know` / `Basic` / `Missing` rules) |
| **Visual Study Notes** | `POST /api/roadmap/ask-ai` | `OpenUIWrapper(layout: "roadmap-ask-ai")` → `RoadmapAskAiResponseBlock` |
| **Interactive Task Quiz** | `POST /api/roadmap/quiz` | `OpenUIWrapper` → `RoadmapQuizCard` (4–5 MCQs with 0-based `correctIndex` & explanations) |

### 3. Streaming Resilience & Strict AST Validation
- **Shared NDJSON Stream Reader (`src/lib/ndjsonReader.ts`):** Handles chunk boundary splits, immediate error-frame aborts, and `AbortController` cancellation cleanly.
- **Runtime Validator (`src/lib/openuiValidators.ts`):** Parses incoming OpenUI Lang with `bridgeSkillParser`, verifying root wrapper invariants, unresolved references, and component bounds before committing state or caching.

### 4. OpenUI End-to-End Dataflow

```mermaid
flowchart TD
  subgraph BuildTime["1. Build-Time Schema & Prompt Pipeline"]
    DEF["defineComponent + Zod v4 Schemas (src/lib/openui.tsx)"]
    GEN["scripts/generate-openui-prompts.ts"]
    ART["bridge-skill.spec.json + 4 Mode Prompts + SHA-256 manifest.json"]
    DEF --> GEN --> ART
  end

  subgraph Runtime["2. Mode-Locked NDJSON Streaming (FastAPI + Nebius)"]
    ACT["User Action: Goal Input / Generate Roadmap / Ask AI / Task Quiz"]
    REQ["Typed FastAPI Route (/skill-gap · /generate-roadmap · /ask-ai · /quiz)"]
    LLM["Nebius LLM Streams Raw openui-lang Tokens"]
    NDJ["FastAPI Emits Framed NDJSON Chunks"]
    ACT --> REQ
    ART -.->|"Injects Verified Mode Prompt"| REQ
    REQ --> LLM --> NDJ
  end

  subgraph ClientRender["3. Live Parsing, Strict Validation & Interactive UI"]
    RDR["Shared NDJSON Reader (ndjsonReader.ts)"]
    PRS["bridgeSkillParser (Incremental openui-lang AST)"]
    VAL["Strict Runtime Validator (openuiValidators.ts)"]
    UI["Live React UI: SkillGapAssessmentCard · RoadmapTrack · AskAiResponseBlock · QuizCard"]
    PREP["Workspace Storage & Save to Prep Deck"]
    NDJ --> RDR --> PRS --> VAL --> UI --> PREP
  end
```

---

## Deep Dive 2: How We Use Monid (Live Market, Hackathon & Interview Intelligence)

LLMs should design interfaces and explain concepts — **they should never invent job URLs, skill-demand percentages, hackathon deadlines, or community interview questions.** BridgeSkill integrates **Monid Direct (`https://api.monid.ai`)** on the FastAPI backend to power real-time career execution as the user progresses through their roadmap.

### 1. Milestone-Driven Live Unlocks (+ Persistent Quick-Access Dock)
As users check off subtasks on their roadmap (and accessible anytime from the bottom-right dock):
- **Every 2 Completed Subtasks → Reddit Interview Questions (`search1api /search`):**
  Fetches recent Reddit discussions for the user's target role and active skills, extracting **verbatim bounded question substrings** directly from crawled post text (filtering out Reddit user-mention chatter like `[u/...]` and status-update noise — zero AI-rewritten or fabricated questions).
- **1st Completed Roadmap Task → Live Hackathons (`search1api /crawl` on `https://hacklist.io/`):**
  Crawls HackList and runs a deterministic parser (`api/services/recommendations/hackathons.py`) that keeps only explicit `Hackathon` entries (filtering out grants, bounties, programs, and expired deadlines), sanitizes prize amounts, separates aggregator vs. official links, and ranks events by skill/theme overlap.
- **2nd Completed Roadmap Task → Matched Jobs & Sampled Skill Demand (`crawl4ai /linkedin/jobs` & `litescrape /google/jobs`):**
  Pulls live job postings (with full 6,000+ character descriptions via Crawl4AI LinkedIn or alternative Google Jobs via Litescrape configured in **Settings**).

### 2. Zero-Hallucination Skill Demand & Deterministic Matching
All numbers shown in the Jobs & Skill Demand view are computed in deterministic Python/TypeScript code (`requirements.py` & `matching.py`), never by an LLM:
- **Sampled Skill Frequency (`count/N descriptions`):** Normalizes skill aliases (`React.js` → `React`, `Postgres` → `PostgreSQL`, `k8s` → `Kubernetes`), counts each skill **at most once per distinct job**, and reports exact sample denominators (*"In the fetched sample"*), plus percentage-point trend deltas when a comparable prior snapshot exists.
- **Transparent Match Score:** Scores each job against the user's onboarding + roadmap profile using `round(100 * (knownMatches + 0.5 * basicMatches) / totalDetectedRequirements)` (`null` when descriptions or skills are absent, excluding skills the user marked to skip).

### 3. Production-Grade Monid Safety & Cost Guardrails
- **Server-Only Key & Fixed 4-Endpoint Allowlist (`api/services/monid/contracts.py`):** `MONID_API_KEY` is stored exclusively on FastAPI in a Pydantic `SecretStr`. Only `crawl4ai /linkedin/jobs`, `litescrape /google/jobs`, `search1api /crawl`, and `search1api /search` are permitted — the browser cannot supply arbitrary providers, endpoints, or crawl URLs.
- **Mandatory `POST /v1/inspect` Before Every Paid `POST /v1/run`:** Validates input containers (`body` vs `queryParams`), allowed/required fields, health status, and pricing before spending a fraction of a cent. Any upstream schema drift fails closed with `MONID_CONTRACT_CHANGED` and zero automatic paid retries/fallbacks.
- **Composite Cost Estimation & Hard Spend Caps:** Accounts for composite per-page fetches (`with_description: true` and `crawl_results`), enforces positive per-run (`$0.05`) and per-refresh (`$0.10`) USD caps, bounded async `202` polling (`GET /v1/runs/{runId}`), `Idempotency-Key` headers, single-flight `asyncio.Lock` deduplication, and halts follow-up runs if `costKnown` is false.
- **Two-Tier 6-Hour Canonical Cache (Zero Accidental Network Calls):** Opening popups, switching tabs, clicking skill-demand filter chips, and saving results into the **Prep Deck** operate 100% on cached canonical data with **zero Monid and zero LLM calls**. Live Monid runs happen **only** when the user clicks **Refresh**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, `@openuidev/react-lang`
- **Backend:** Python 3.13, FastAPI, Uvicorn (`uv`), `httpx` (async Monid Direct client), `openai` SDK (Nebius Token Factory NDJSON streaming)

---

## Local Setup & Quick Start

### 1. Prerequisites
- **Node.js 20+** and `npm`
- **Python 3.13+** and [`uv`](https://docs.astral.sh/uv/)

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and add your keys (never commit `.env`):

```bash
cp .env.example .env
```

```env
# Nebius OpenAI-compatible LLM (powers OpenUI generative interfaces)
NEBIUS_API_KEY=your_token_factory_key_here
NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1/
LLM_MODEL=google/gemma-3-27b-it

# Monid Live Web Intelligence (powers live Jobs, Hackathons & Reddit Interviews)
MONID_API_KEY=your_monid_api_key_here
MONID_BASE_URL=https://api.monid.ai
MONID_MAX_COST_PER_RUN_USD=0.05
MONID_MAX_COST_PER_REFRESH_USD=0.10
MONID_JOBS_MAX_RUNS=2
MONID_HACKATHONS_MAX_RUNS=1
MONID_INTERVIEWS_MAX_RUNS=1
MONID_CACHE_TTL_SEC=21600
```

### 3. Install Dependencies

```bash
uv sync
npm install
```

### 4. Start Backend & Frontend Together (Single Command)

Both helper scripts automatically clean up stale processes on ports `8000` / `5173`, launch FastAPI (`http://127.0.0.1:8000`) and Vite (`http://localhost:5173`) together, and shut both down cleanly on `Ctrl+C`:

**Bash (Git Bash / macOS / Linux / WSL):**
```bash
bash dev.sh
# or:
chmod +x dev.sh && ./dev.sh
```

Open **[http://localhost:5173](http://localhost:5173)** in your browser.

