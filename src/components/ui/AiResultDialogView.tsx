import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { useStreamAutoScroll } from '../../hooks/useStreamAutoScroll';

export interface AiResultDialogViewProps {
  open: boolean;
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: ReactNode;
  onClose: () => void;
  headerActions?: ReactNode;
  footer?: ReactNode;
  autoScrollEnabled?: boolean;
  autoScrollTrigger?: number;
  children: ReactNode;
}

/**
 * Reusable dark/olive dialog view for Roadmap Ask AI, Quiz, and Quiz Attempt surfaces.
 */
export function AiResultDialogView({
  open,
  title,
  subtitle,
  badge = 'ASK AI',
  icon,
  onClose,
  headerActions,
  footer,
  autoScrollEnabled = false,
  autoScrollTrigger = 0,
  children,
}: AiResultDialogViewProps) {
  const { containerRef, onScroll, onWheel } = useStreamAutoScroll<HTMLDivElement>({
    itemCount: autoScrollTrigger,
    enabled: open && autoScrollEnabled,
    bottomThreshold: 36,
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="ai-result-dialog"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#cad6a4]/30 bg-[#060d1c]/98 shadow-2xl shadow-black/60"
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#cad6a4]/40 bg-[#a7b785]/15 text-[#cad6a4]">
                  {icon ?? <Sparkles className="h-4 w-4" aria-hidden="true" />}
                </div>
                <div className="min-w-0">
                  {badge && (
                    <span className="inline-block rounded-full border border-[#cad6a4]/35 bg-[#a7b785]/12 px-2 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
                      {badge}
                    </span>
                  )}
                  <h2 className={`${badge ? 'mt-1' : ''} truncate text-base sm:text-lg font-extrabold tracking-tight text-white`}>
                    {title}
                  </h2>
                  {subtitle && <p className="mt-0.5 truncate text-xs text-slate-400">{subtitle}</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="rounded-xl border border-white/10 p-2 text-slate-400 transition hover:border-[#cad6a4]/40 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            <div
              ref={containerRef}
              onScroll={onScroll}
              onWheel={onWheel}
              className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6"
            >
              {children}
            </div>

            {footer && (
              <footer className="shrink-0 border-t border-white/10 bg-[#070f20]/90 px-5 py-3.5 sm:px-6">
                {footer}
              </footer>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
