import { useTriggerAction } from '@openuidev/react-lang';
import { Bookmark, BookmarkCheck, ExternalLink, Play } from 'lucide-react';
import { useRoadmapAskAiActionState } from '../RoadmapAskAiActionContext';

export function RoadmapAskAiSaveToolbar({
  itemId,
  saveLabel = 'Save to Prep',
  showAttempt = false,
}: {
  itemId: string;
  saveLabel?: string;
  showAttempt?: boolean;
}) {
  const triggerAction = useTriggerAction();
  const { actionsEnabled, savedItemIds, onViewPrep } = useRoadmapAskAiActionState();
  const isSaved = Boolean(itemId && savedItemIds.has(itemId));

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {showAttempt && (
        <button
          type="button"
          disabled={!actionsEnabled || !itemId}
          onClick={() =>
            triggerAction(`Attempt quiz ${itemId}`, undefined, {
              type: 'attempt_practice_quiz',
              params: { itemId },
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] px-3 py-1.5 text-[11px] font-bold text-[#08100a] transition shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Play className="h-3 w-3" aria-hidden="true" />
          <span>Attempt as quiz</span>
        </button>
      )}

      <button
        type="button"
        disabled={!actionsEnabled || !itemId}
        onClick={() =>
          triggerAction(`Save ${itemId} to Prep`, undefined, {
            type: 'save_prep_item',
            params: { itemId },
          })
        }
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          isSaved
            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
            : 'border-[#cad6a4]/35 bg-[#a7b785]/12 text-[#e4edd0] hover:border-[#cad6a4] hover:bg-[#a7b785]/22'
        }`}
      >
        {isSaved ? (
          <>
            <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Saved</span>
          </>
        ) : (
          <>
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saveLabel}</span>
          </>
        )}
      </button>

      {isSaved && onViewPrep && (
        <button
          type="button"
          onClick={onViewPrep}
          className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b172c] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#cad6a4]/50 hover:text-white transition cursor-pointer"
        >
          <span>View in Prep</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
