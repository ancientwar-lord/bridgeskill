import { useState, type ReactNode } from 'react';
import { Check, Code2, Copy } from 'lucide-react';

export interface RoadmapAskAiCodePayload {
  itemId: string;
  code: string;
  language: string;
  caption?: string;
}

export function RoadmapAskAiCodeView({
  code,
  language,
  caption,
  headerAction,
}: Omit<RoadmapAskAiCodePayload, 'itemId'> & { headerAction?: ReactNode }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {});
  };

  return (
    <section className="rounded-2xl border border-[#cad6a4]/30 bg-[#081225]/95 p-5 space-y-3 shadow-lg shadow-black/30">
      <header className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#cad6a4]">
          <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Code Example</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-white/10 bg-[#040a17] px-2 py-0.5 text-[10px] font-mono uppercase text-slate-400">
            {language}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#040a17] px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-[#cad6a4]/45 hover:text-white transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
          {headerAction}
        </div>
      </header>

      <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#040a17] p-4 text-xs sm:text-[13px] font-mono leading-relaxed text-[#e4edd0]">
        <code>{code}</code>
      </pre>

      {caption && <p className="text-xs text-slate-400">{caption}</p>}
    </section>
  );
}
