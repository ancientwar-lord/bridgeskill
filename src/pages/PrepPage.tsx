import { AlertTriangle, Bookmark, Play, Trash2 } from 'lucide-react';
import type { StoredPrepItem } from '../lib/prepStorage';
import { RoadmapAskAiConceptView } from '../components/openui/views/RoadmapAskAiConceptView';
import { RoadmapAskAiDiagramView } from '../components/openui/views/RoadmapAskAiDiagramView';
import { RoadmapAskAiCodeView } from '../components/openui/views/RoadmapAskAiCodeView';
import {
  RoadmapAskAiPracticeView,
  type RoadmapAskAiPracticePayload,
} from '../components/openui/views/RoadmapAskAiPracticeView';
import { HackathonResults } from '../components/recommendations/HackathonResults';
import { InterviewQuestionList } from '../components/recommendations/InterviewQuestionList';
import { JobResults } from '../components/recommendations/JobResults';
import { SkillDemandView } from '../components/recommendations/SkillDemandView';

interface PrepPageProps {
  items: StoredPrepItem[];
  storageError?: string | null;
  onAttemptQuiz: (quiz: RoadmapAskAiPracticePayload, sourceTitle: string) => void;
  onRemoveItem: (saveId: string) => void;
}

const KIND_LABELS: Record<StoredPrepItem['kind'], string> = {
  concept: 'CONCEPT',
  diagram: 'DIAGRAM',
  code: 'CODE',
  quiz: 'PRACTICE QUIZ',
  hackathons: 'HACKATHONS',
  interviews: 'INTERVIEW QUESTIONS',
  jobs: 'JOBS & DEMAND',
};

function formatSavedTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function PrepPage({
  items,
  storageError,
  onAttemptQuiz,
  onRemoveItem,
}: PrepPageProps) {
  return (
    <div className="space-y-6 pb-12">
      {storageError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-950/30 p-4 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" aria-hidden="true" />
          <span>{storageError}</span>
        </div>
      )}

      {items.length === 0 ? (
        <section className="mx-auto max-w-xl rounded-3xl border border-[#a7b785]/20 bg-[#081124]/85 px-6 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#cad6a4]/30 bg-[#a7b785]/12 text-[#cad6a4]">
            <Bookmark className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-white">No saved Prep items yet</h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-400 leading-relaxed">
            Open <span className="font-semibold text-[#cad6a4]">Ask AI</span> on any roadmap task or
            subtask and click <span className="font-semibold text-white">Save to Prep</span> or{' '}
            <span className="font-semibold text-white">Save quiz for later</span> to build your
            personal revision deck.
          </p>
        </section>
      ) : (
        <div className="space-y-5">
          {items.map((item) => (
            <article
              key={item.saveId}
              className="rounded-3xl border border-[#a7b785]/25 bg-[#070f20]/90 p-5 space-y-4 shadow-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="rounded-full border border-[#cad6a4]/35 bg-[#a7b785]/15 px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
                    {KIND_LABELS[item.kind]}
                  </span>
                  <span className="truncate text-xs font-semibold text-slate-200">
                    {item.sourceTitle}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    · Saved {formatSavedTime(item.savedAt)}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.kind === 'quiz' && (
                    <button
                      type="button"
                      onClick={() => onAttemptQuiz(item.payload, item.sourceTitle)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] px-3.5 py-1.5 text-xs font-bold text-[#08100a] transition cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Attempt quiz</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.saveId)}
                    title="Remove from Prep"
                    aria-label={`Remove ${item.sourceTitle} from Prep`}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0b172c] px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:border-rose-400/50 hover:text-rose-200 transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </div>
              </div>

              {item.kind === 'concept' && (
                <RoadmapAskAiConceptView
                  conceptTitle={item.payload.conceptTitle}
                  summary={item.payload.summary}
                  keyPoints={item.payload.keyPoints}
                  commonMistake={item.payload.commonMistake}
                />
              )}
              {item.kind === 'diagram' && (
                <RoadmapAskAiDiagramView
                  title={item.payload.title}
                  steps={item.payload.steps}
                  caption={item.payload.caption}
                />
              )}
              {item.kind === 'code' && (
                <RoadmapAskAiCodeView
                  code={item.payload.code}
                  language={item.payload.language}
                  caption={item.payload.caption}
                />
              )}
              {item.kind === 'quiz' && (
                <RoadmapAskAiPracticeView
                  title={item.payload.title}
                  difficulty={item.payload.difficulty}
                  questions={item.payload.questions}
                />
              )}
              {item.kind === 'hackathons' && (
                <HackathonResults hackathons={item.payload.hackathons} />
              )}
              {item.kind === 'interviews' && (
                <InterviewQuestionList questions={item.payload.questions} />
              )}
              {item.kind === 'jobs' && (
                <div className="space-y-4">
                  {item.payload.skillDemand.length > 0 && (
                    <SkillDemandView
                      items={item.payload.skillDemand}
                      sampleSize={item.payload.sampleSize}
                      fetchedAt={item.payload.fetchedAt ?? null}
                      activeFilterSkillId={null}
                      onToggleFilterSkill={() => {}}
                    />
                  )}
                  <JobResults jobs={item.payload.jobs} />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
