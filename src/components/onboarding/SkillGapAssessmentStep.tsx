import { AlertTriangle, ArrowLeft, ArrowRight, Loader2, RotateCcw } from 'lucide-react';
import { Renderer, type ActionEvent } from '@openuidev/react-lang';
import { bridgeSkillLibrary } from '../../lib/openui';

interface SkillGapAssessmentStepProps {
  generating: boolean;
  isRunning: boolean;
  error: string | null;
  streamError: string | null;
  hasRenderableUi: boolean;
  latestAssistantText: string;
  validationFailed: boolean;
  onEditGoal: () => void;
  onRetryStream: () => void;
  onGenerateDirectly: () => void;
  onGenerateWithAssessment: () => void;
  onOpenUIAction: (event: ActionEvent) => void;
}

function SkillGapErrorState({
  title,
  description,
  generating,
  onRetry,
  onGenerateDirectly,
}: {
  title: string;
  description: string;
  generating: boolean;
  onRetry: () => void;
  onGenerateDirectly: () => void;
}) {
  return (
    <div className="rounded-2xl border border-amber-400/35 bg-[#12101a]/95 p-5 space-y-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-bold text-white">{title}</h3>
          <p className="text-xs text-slate-300 mt-1">{description}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300/35 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs font-semibold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry Skill Gap Check</span>
        </button>
        <button
          type="button"
          disabled={generating}
          onClick={onGenerateDirectly}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] text-[#08100a] text-xs font-bold cursor-pointer"
        >
          <span>Generate Roadmap Directly</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function SkillGapAssessmentStep({
  generating,
  isRunning,
  error,
  streamError,
  hasRenderableUi,
  latestAssistantText,
  validationFailed,
  onEditGoal,
  onRetryStream,
  onGenerateDirectly,
  onGenerateWithAssessment,
  onOpenUIAction,
}: SkillGapAssessmentStepProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <button
          type="button"
          disabled={generating}
          onClick={onEditGoal}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-[#cad6a4] transition cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit Goal</span>
        </button>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
          Quick Skill Gap Assessment
        </h2>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {streamError ? (
        <SkillGapErrorState
          title="Could not load Skill Gap Assessment"
          description={streamError}
          generating={generating}
          onRetry={onRetryStream}
          onGenerateDirectly={onGenerateDirectly}
        />
      ) : validationFailed ? (
        <SkillGapErrorState
          title="Skill Gap validation error"
          description="The model response did not pass strict OpenUI validation. Retry on the same route or generate your roadmap directly."
          generating={generating}
          onRetry={onRetryStream}
          onGenerateDirectly={onGenerateDirectly}
        />
      ) : (
        <div className="h-[500px] flex flex-col rounded-2xl border border-[#cad6a4]/35 bg-[#091224]/95 shadow-2xl overflow-hidden">
          <div className="flex-1 min-h-0 overflow-hidden">
            {!hasRenderableUi && isRunning ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#cad6a4]" />
                <p className="text-sm font-semibold text-white">
                  Generating your interactive Skill Gap Assessment...
                </p>
                <p className="text-xs text-slate-400">
                  Analyzing your goal and preparing core skill checkpoints
                </p>
              </div>
            ) : (
              <Renderer
                response={latestAssistantText}
                library={bridgeSkillLibrary}
                isStreaming={isRunning}
                onAction={onOpenUIAction}
              />
            )}
          </div>

          <div className="shrink-0 flex items-center justify-end border-t border-white/10 bg-[#070f20]/90 px-5 py-3.5">
            <button
              type="button"
              disabled={generating}
              onClick={onGenerateWithAssessment}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] text-[#08100a] text-xs sm:text-sm font-bold transition shadow-lg shadow-[#8d9e6e]/30 cursor-pointer disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building Roadmap...</span>
                </>
              ) : (
                <>
                  <span>Generate My Roadmap</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
