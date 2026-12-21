import type { ReactNode } from 'react';
import { CheckCircle2, Compass, Lightbulb } from 'lucide-react';

export interface RoadmapAskAiConceptPayload {
  itemId: string;
  conceptTitle: string;
  summary: string;
  keyPoints: string[];
  commonMistake: string;
}

export function RoadmapAskAiConceptView({
  conceptTitle,
  summary,
  keyPoints,
  commonMistake,
  headerAction,
}: Omit<RoadmapAskAiConceptPayload, 'itemId'> & { headerAction?: ReactNode }) {
  const safePoints = Array.isArray(keyPoints)
    ? keyPoints.filter((pt) => typeof pt === 'string' && pt.trim().length > 0)
    : [];

  return (
    <article className="rounded-2xl border border-[#cad6a4]/30 bg-[#081225]/95 p-5 sm:p-6 text-slate-100 shadow-lg shadow-black/30 space-y-5">
      <header className="space-y-2 border-b border-white/10 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#cad6a4]/35 bg-[#a7b785]/12 px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
            <Lightbulb className="h-3 w-3" aria-hidden="true" />
            <span>Concept Breakdown</span>
          </div>
          {headerAction}
        </div>
        <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
          {conceptTitle}
        </h3>
        <p className="text-sm leading-relaxed text-slate-300">{summary}</p>
      </header>

      {safePoints.length > 0 && (
        <section className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#cad6a4]">
            Key Takeaways
          </h4>
          <ul className="space-y-2">
            {safePoints.map((point, idx) => (
              <li
                key={`${idx}-${point.slice(0, 24)}`}
                className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-[#0b172c]/70 px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#cad6a4]"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="relative overflow-hidden rounded-xl border border-[#a7b785]/25 border-l-2 border-l-[#cad6a4] bg-[#0b172c]/85 px-4 py-3.5 space-y-1.5">
        <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
          <Compass className="h-3.5 w-3.5 shrink-0 text-[#cad6a4]" aria-hidden="true" />
          <span>Watch Out · Common Mistake</span>
        </div>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-200">{commonMistake}</p>
      </section>
    </article>
  );
}
