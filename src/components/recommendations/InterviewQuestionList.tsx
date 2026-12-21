import { ExternalLink } from 'lucide-react';
import type { CanonicalQuestion } from '../../lib/recommendationsSchemas';

interface InterviewQuestionListProps {
  questions: CanonicalQuestion[];
}

export function InterviewQuestionList({ questions }: InterviewQuestionListProps) {
  if (questions.length === 0) return null;

  return (
    <div className="space-y-3">
      {questions.map((q) => (
        <article
          key={q.questionId}
          className="rounded-2xl border border-[#a7b785]/22 bg-[#091326]/90 p-4 space-y-2"
        >
          <p className="text-sm font-semibold text-white leading-relaxed">{q.text}</p>
          <p className="text-[11px] text-slate-400 line-clamp-2">{q.sourceTitle}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] font-mono text-slate-400">
            <span>{q.sourceName}</span>
            <a
              href={q.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#050c1b] px-2.5 py-1 text-[11px] font-sans font-semibold text-slate-200 hover:border-[#cad6a4]/60 hover:text-white"
            >
              <span>View Reddit thread</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </article>
      ))}
    </div>
  );
}
