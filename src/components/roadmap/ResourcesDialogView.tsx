import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Book, ExternalLink, FileText, PlayCircle, X } from 'lucide-react';
import type { CuratedResourceLink, ResolvedTaskResources } from '../../lib/taskResources';

function ResourceSection({
  icon,
  title,
  links,
}: {
  icon: ReactNode;
  title: string;
  links: CuratedResourceLink[];
}) {
  if (links.length === 0) return null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2.5">
        {icon}
        <h4 className="text-[11px] font-mono font-bold text-[#cad6a4] uppercase tracking-wider">
          {title}
        </h4>
      </div>
      <div className="space-y-2">
        {links.map((item) => (
          <a
            key={item.url}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d182d] px-3.5 py-2.5 text-left transition-all hover:border-[#cad6a4]/55 hover:bg-[#11203a]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate text-xs sm:text-[13px] font-semibold text-slate-100 group-hover:text-white">
                {item.title}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-mono text-slate-400">
                {item.source}
              </p>
            </div>
            <ExternalLink
              className="w-3.5 h-3.5 shrink-0 opacity-65 group-hover:opacity-100 text-[#cad6a4]"
              aria-hidden="true"
            />
          </a>
        ))}
      </div>
    </div>
  );
}

interface ResourcesDialogViewProps {
  open: boolean;
  title: string;
  resources: ResolvedTaskResources;
  onClose: () => void;
}

export function ResourcesDialogView({
  open,
  title,
  resources,
  onClose,
}: ResourcesDialogViewProps) {
  if (typeof document === 'undefined') return null;

  const hasAny = resources.officialDocs.length > 0 || resources.featuredVideos.length > 0;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Official Docs & Learning Resources"
            className="relative mx-4 flex max-h-[75vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#a7b785]/35 bg-[#091224] shadow-2xl text-slate-100"
            initial={{ scale: 0.92, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 18 }}
          >
            <div className="border-b border-white/10 bg-[#0c172b] px-5 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Book className="h-4 w-4 text-[#cad6a4]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-white">Official Docs &amp; Articles</h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close resources dialog"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 truncate text-xs text-slate-400">{title}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <ResourceSection
                icon={<FileText className="h-3.5 w-3.5 text-[#cad6a4]" aria-hidden="true" />}
                title="Official Documentation & Articles"
                links={resources.officialDocs}
              />

              <ResourceSection
                icon={<PlayCircle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />}
                title="Featured Technical Talks"
                links={resources.featuredVideos}
              />

              {!hasAny && (
                <p className="py-6 text-center text-sm text-slate-400">
                  No resources available for this task.
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
