interface RoadmapAskAiPracticeQuestionRowProps {
  index: number;
  question: string;
}

/**
 * Question row shown in RoadmapAskAiPracticeView and PrepPage.
 * Never renders options, correctIndex, explanations, or scores before Attempt.
 */
export function RoadmapAskAiPracticeQuestionRow({
  index,
  question,
}: RoadmapAskAiPracticeQuestionRowProps) {
  return (
    <li className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-[#0b172c]/70 px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
      <span className="mt-0.5 shrink-0 font-mono text-[11px] font-bold text-[#cad6a4]">
        Q{index + 1}.
      </span>
      <span>{question}</span>
    </li>
  );
}
