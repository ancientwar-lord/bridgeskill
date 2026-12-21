import { useState } from 'react';
import { HelpCircle, RotateCcw } from 'lucide-react';
import type { QuizQuestionData } from '../schemas';
import { RoadmapQuizQuestionRow } from '../rows/RoadmapQuizQuestionRow';

export interface RoadmapQuizViewProps {
  title: string;
  difficulty?: string;
  questions: QuizQuestionData[];
}

/**
 * Pure React interactive quiz view shared by RoadmapQuizCard (OpenUI) and RoadmapQuizAttemptDialog (local Attempt).
 * Zero fallback ID synthesis: every question uses its validated unique q.id.
 */
export function RoadmapQuizView({ title, difficulty, questions }: RoadmapQuizViewProps) {
  const safeQuestions = Array.isArray(questions)
    ? questions.filter(
        (q) =>
          Boolean(q && typeof q.id === 'string' && q.id.trim().length > 0) &&
          typeof q.question === 'string' &&
          q.question.trim().length > 0,
      )
    : [];
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const answeredCount = Object.keys(answers).length;
  const correctCount = safeQuestions.reduce(
    (score, q) => (answers[q.id] === q.correctIndex ? score + 1 : score),
    0,
  );

  const handlePick = (questionId: string, optionIndex: number) => {
    if (answers[questionId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  return (
    <div className="rounded-2xl border border-[#cad6a4]/30 bg-[#091224]/95 p-5 space-y-5 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <HelpCircle className="h-4 w-4 shrink-0 text-[#cad6a4]" aria-hidden="true" />
          <h3 className="truncate text-sm sm:text-base font-bold text-white">{title}</h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {difficulty && (
            <span className="rounded-full border border-[#cad6a4]/30 bg-[#a7b785]/12 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider text-[#cad6a4]">
              {difficulty}
            </span>
          )}
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-mono font-bold text-emerald-200">
            Score: {correctCount}/{safeQuestions.length}
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {safeQuestions.map((q, qIdx) => (
          <RoadmapQuizQuestionRow
            key={q.id}
            index={qIdx}
            question={q}
            pickedIndex={answers[q.id]}
            onSelectOption={handlePick}
          />
        ))}
      </div>

      {answeredCount > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <span className="text-[11px] font-mono text-slate-400">
            {answeredCount} of {safeQuestions.length} answered
          </span>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#cad6a4]/35 bg-[#a7b785]/12 px-3 py-1.5 text-xs font-semibold text-[#cad6a4] transition hover:border-[#cad6a4] hover:bg-[#a7b785]/22 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retake Quiz</span>
          </button>
        </div>
      )}
    </div>
  );
}
