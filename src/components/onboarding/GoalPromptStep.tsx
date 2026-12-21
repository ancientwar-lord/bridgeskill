import { useRef } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { STARTER_PROMPTS } from '../../lib/onboardingUtils';

interface GoalPromptStepProps {
  canCancel: boolean;
  prompt: string;
  generating: boolean;
  error: string | null;
  onPromptChange: (value: string) => void;
  onSubmit: (e?: React.FormEvent) => void;
}

export function GoalPromptStep({
  canCancel,
  prompt,
  generating,
  error,
  onPromptChange,
  onSubmit,
}: GoalPromptStepProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSelectSuggestion = (text: string) => {
    onPromptChange(text);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(text.length, text.length);
      }
    });
  };

  return (
    <>
      <div className="text-center space-y-3">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
          {canCancel ? 'Recreate your ' : 'Start your '}
          <span className="bg-linear-to-r from-[#e4edd0] via-[#cad6a4] to-[#9eb07e] bg-clip-text text-transparent">
            learning journey
          </span>
        </h1>
        <p className="text-sm sm:text-base text-slate-300/85 max-w-xl mx-auto leading-relaxed">
          Which career role, tech stack, or internship goal you&apos;re aiming for?
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="rounded-3xl border border-[#a7b785]/35 bg-[#091224]/90 p-5 sm:p-6 shadow-2xl backdrop-blur-xl focus-within:border-[#cad6a4]/75 transition-colors">
          <div className="mb-4 space-y-2.5 border-b border-white/10 pb-4 px-2">
            <p className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
              Quick starter prompts
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={generating}
                  onClick={() => handleSelectSuggestion(item.text)}
                  className="rounded-xl border border-[#a7b785]/25 bg-[#0a1426]/80 px-3.5 py-2 text-left text-xs font-medium text-[#d7e3b3] hover:border-[#cad6a4]/65 hover:bg-[#a7b785]/15 hover:text-white transition cursor-pointer disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <label htmlFor="career-prompt" className="sr-only">
            Describe your target career path
          </label>
          <textarea
            id="career-prompt"
            ref={textareaRef}
            rows={4}
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !generating) {
                onSubmit();
              }
            }}
            disabled={generating}
            placeholder="e.g., Aiming for an AI Engineer or Backend Engineer role in 3 months, focusing on APIs, RAG pipelines, SQL, Docker, and real interview prep..."
            className="w-full resize-none bg-transparent px-2 py-1.5 text-base sm:text-lg text-white placeholder:text-slate-500 focus:outline-none leading-relaxed disabled:opacity-60"
          />

          <div className="mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-3 px-1">
            <button
              type="submit"
              disabled={generating || prompt.trim().length < 3}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] text-[#08100a] text-xs sm:text-sm font-bold transition shadow-lg shadow-[#8d9e6e]/30 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Continue to Skill Check</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200"
          >
            {error}
          </div>
        )}
      </form>
    </>
  );
}
