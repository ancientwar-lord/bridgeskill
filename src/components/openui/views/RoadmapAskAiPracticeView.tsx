import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';
import type { QuizQuestionData } from '../schemas';
import { RoadmapAskAiPracticeQuestionRow } from '../rows/RoadmapAskAiPracticeQuestionRow';

export interface RoadmapAskAiPracticePayload {
  itemId: string;
  title: string;
  difficulty?: string;
  questions: QuizQuestionData[];
}

/**
 * Pure non-interactive practice questions preview.
 * Renders ONLY question text, title, difficulty, and count — hides options, answers, explanations, and score.
 */
export function RoadmapAskAiPracticeView({
  title,
  difficulty,
  questions,
  headerAction,
}: Omit<RoadmapAskAiPracticePayload, 'itemId'> & { headerAction?: ReactNode }) {
  const safeQuestions = Array.isArray(questions) ? questions : [];

  return (
    <section className="rounded-2xl border border-[#cad6a4]/30 bg-[#081225]/95 p-5 space-y-4 shadow-lg shadow-black/30">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <HelpCircle className="h-4 w-4 shrink-0 text-[#cad6a4]" aria-hidden="true" />
          <h3 className="truncate text-sm sm:text-base font-bold text-white">{title}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {difficulty && (
            <span className="rounded-full border border-[#cad6a4]/30 bg-[#a7b785]/12 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#cad6a4]">
              {difficulty}
            </span>
          )}
          <span className="rounded-full border border-white/10 bg-[#040a17] px-2.5 py-0.5 text-[10px] font-mono text-slate-300">
            {safeQuestions.length} questions
          </span>
          {headerAction}
        </div>
      </header>

      <ol className="space-y-2">
        {safeQuestions.map((q, idx) => (
          <RoadmapAskAiPracticeQuestionRow key={q.id} index={idx} question={q.question} />
        ))}
      </ol>
    </section>
  );
}
