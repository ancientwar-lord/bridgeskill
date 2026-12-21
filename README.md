# BridgeSkill

BridgeSkill helps developers bridge the skill gap created by fast-paced AI advancements — turning career goals into gap-aware multi-track roadmaps, interactive Roadmap Ask AI concept explanations (with diagrams, code, and practice questions), task quizzes, and a personal Prep deck.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, custom OpenUI (`@openuidev/react-lang`)
- **Backend:** Python 3.13, FastAPI, Uvicorn (`uv`), Direct Nebius OpenAI-compatible NDJSON streaming
- **Deployment:** Vercel (`vercel.json` includes `api/generated/openui/**` and SPA/API rewrites)

## OpenUI API Routes

| Mode | Route | Output Contract |
| :--- | :--- | :--- |
| Roadmap Ask AI (Task / Subtask) | `POST /api/roadmap/ask-ai` | `OpenUIWrapper(layout: "roadmap-ask-ai")` → `RoadmapAskAiResponseBlock` (`RoadmapAskAiConceptItem` + optional diagram/code/practice) |
| Explicit Quiz Button | `POST /api/roadmap/quiz` | `OpenUIWrapper` → `RoadmapQuizCard` (4–5 questions) |
| Onboarding Skill Gap | `POST /api/roadmap/onboarding/skill-gap` | `OpenUIWrapper` → `SkillGapAssessmentCard` (4–8 skills) |
| Onboarding Roadmap | `POST /api/roadmap/onboarding/generate-roadmap` | `OpenUIWrapper` → `RoadmapTrack` / `RoadmapTask` (`subtasks`) |

## Local Development

### 1. Environment Variables

Copy `.env.example` to `.env` and add your Nebius API key:

```bash
cp .env.example .env
```

```env
NEBIUS_API_KEY=your_nebius_api_key_here
```

### 2. Quick Start — Run Backend & Frontend Together

After installing dependencies (`uv sync` and `npm install`), start both the FastAPI backend (`http://127.0.0.1:8000`) and Vite frontend (`http://localhost:5173`) with one command:

**Bash (Git Bash / macOS / Linux / WSL):**

```bash
bash dev.sh
# or make it executable once:
chmod +x dev.sh && ./dev.sh
```


Open [http://localhost:5173](http://localhost:5173) in your browser.

## Scripts & Verification Commands

- `npm run generate:openui` — Generate shared spec, 4 mode prompts, and SHA-256 manifest into `api/generated/openui/`
- `npm run test:openui` — Run Vitest validation, few-shot, storage isolation, and migration 
