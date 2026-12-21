import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export type StatusToastVariant = 'loading' | 'success' | 'error' | 'info';

export interface StatusToastProps {
  open: boolean;
  variant: StatusToastVariant;
  message: string;
  positionClassName?: string;
  onDismiss?: () => void;
}

const VARIANT_STYLES: Record<StatusToastVariant, string> = {
  loading: 'border-[#cad6a4]/35 bg-[#091224]/95 text-slate-100 shadow-black/50',
  success:
    'border-emerald-400/60 bg-emerald-950/95 text-emerald-50 shadow-emerald-950/70 ring-1 ring-emerald-400/25',
  error: 'border-rose-400/45 bg-[#1b0b12]/95 text-rose-100 shadow-rose-950/50',
  info: 'border-sky-400/40 bg-[#081526]/95 text-sky-100 shadow-sky-950/50',
};

function VariantIcon({ variant }: { variant: StatusToastVariant }) {
  if (variant === 'loading') {
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#cad6a4]" aria-hidden="true" />;
  }
  if (variant === 'success') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />;
  }
  if (variant === 'error') {
    return <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />;
  }
  return <Info className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />;
}

export function StatusToast({
  open,
  variant,
  message,
  positionClassName = 'bottom-6 right-5',
  onDismiss,
}: StatusToastProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className={`fixed z-50 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${positionClassName} ${VARIANT_STYLES[variant]}`}
        >
          <VariantIcon variant={variant} />
          <span>{message}</span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="ml-1 rounded-lg p-0.5 text-current/70 hover:bg-white/10 hover:text-current transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
