import { CheckCircle2, XCircle } from 'lucide-react';
import type { QuizQuestionData } from '../schemas';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface RoadmapQuizQuestionRowProps {
  index: number;
  question: QuizQuestionData;
  pickedIndex: number | undefined;
  onSelectOption: (questionId: string, optionIndex: number) => void;
}

export function RoadmapQuizQuestionRow({
  index,
  question,
  pickedIndex,
  onSelectOption,
}: RoadmapQuizQuestionRowProps) {
  const isAnswered = pickedIndex !== undefined;
  const isRight = pickedIndex === question.correctIndex;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d182d]/90 p-4 space-y-3">
      <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
        <span className="mr-2 font-mono text-[#cad6a4]">Q{index + 1}.</span>
        {question.question}
      </p>

      <div className="grid grid-cols-1 gap-2">
        {(Array.isArray(question.options) ? question.options : []).map((opt, optIdx) => {
          const isCorrectOption = optIdx === question.correctIndex;
          const isPickedOption = pickedIndex === optIdx;

          let styleClass =
            'border-white/10 bg-[#091224] text-slate-200 hover:border-[#cad6a4]/45 hover:text-white cursor-pointer';
          if (isAnswered) {
            if (isCorrectOption) {
              styleClass =
                'border-emerald-400/60 bg-emerald-500/15 text-emerald-100 cursor-default';
            } else if (isPickedOption) {
              styleClass = 'border-rose-400/60 bg-rose-500/15 text-rose-100 cursor-default';
            } else {
              styleClass = 'border-white/5 bg-[#091224]/60 text-slate-500 cursor-default';
            }
          }

          return (
            <button
              key={`${question.id}-opt-${optIdx}`}
              type="button"
              disabled={isAnswered}
              onClick={() => onSelectOption(question.id, optIdx)}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${styleClass}`}
            >
              <span className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 shrink-0 font-mono text-[10px] font-bold text-[#cad6a4]">
                  {OPTION_LETTERS[optIdx] ?? optIdx + 1}.
                </span>
                <span className="leading-relaxed">{opt}</span>
              </span>
              {isAnswered && isCorrectOption && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              )}
              {isAnswered && isPickedOption && !isCorrectOption && (
                <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
            isRight
              ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
              : 'border-amber-400/30 bg-amber-500/10 text-amber-100'
          }`}
        >
          <span className="font-bold mr-1.5">{isRight ? 'Correct:' : 'Explanation:'}</span>
          {question.explanation}
        </div>
      )}
    </div>
  );
}
