import type { ReactNode } from 'react';
import { ArrowDown, GitBranch } from 'lucide-react';
import type { DiagramStepData } from '../schemas';

export interface RoadmapAskAiDiagramPayload {
  itemId: string;
  title: string;
  steps: DiagramStepData[];
  caption?: string;
}

/**
 * Pure inline React/SVG step-flow diagram view.
 */
export function RoadmapAskAiDiagramView({
  title,
  steps,
  caption,
  headerAction,
}: Omit<RoadmapAskAiDiagramPayload, 'itemId'> & { headerAction?: ReactNode }) {
  const safeSteps = Array.isArray(steps) ? steps : [];

  return (
    <section className="rounded-2xl border border-[#cad6a4]/30 bg-[#081225]/95 p-5 space-y-4 shadow-lg shadow-black/30">
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#cad6a4]/35 bg-[#a7b785]/12 px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
            <GitBranch className="h-3 w-3" aria-hidden="true" />
            <span>Visual Diagram</span>
          </div>
          {headerAction}
        </div>
        <h3 className="text-sm sm:text-base font-bold text-white">{title}</h3>
      </header>

      <ol className="space-y-2">
        {safeSteps.map((step, idx) => (
          <li key={`${idx}-${step.label}`} className="flex flex-col items-stretch">
            <div className="flex items-start gap-3 rounded-xl border border-[#a7b785]/30 bg-[#0b172c]/90 px-4 py-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#cad6a4]/45 bg-[#a7b785]/15 font-mono text-[11px] font-bold text-[#e4edd0]">
                {idx + 1}
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-white">{step.label}</p>
                {step.detail && (
                  <p className="text-xs text-slate-300 leading-relaxed">{step.detail}</p>
                )}
              </div>
            </div>
            {idx < safeSteps.length - 1 && (
              <div className="flex justify-center py-1" aria-hidden="true">
                <ArrowDown className="h-4 w-4 text-[#cad6a4]/70" />
              </div>
            )}
          </li>
        ))}
      </ol>

      {caption && (
        <p className="border-t border-white/10 pt-2.5 text-xs text-slate-400 italic">{caption}</p>
      )}
    </section>
  );
}
