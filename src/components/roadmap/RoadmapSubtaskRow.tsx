import { CheckCircle2, Circle, Sparkles } from 'lucide-react';
import type { RoadmapSubtaskData, RoadmapTaskData } from '../../lib/api';
import { buildYoutubeSearchUrl } from '../../lib/onboardingUtils';
import { YoutubeIcon } from '../icons/YoutubeIcon';

interface RoadmapSubtaskRowProps {
  task: RoadmapTaskData;
  subtask: RoadmapSubtaskData;
  onToggleSubtask?: (subtaskId: string) => void;
  onRoadmapAskAi?: (target: {
    type: 'subtask';
    task: RoadmapTaskData;
    subtask: RoadmapSubtaskData;
  }) => void;
}

export function RoadmapSubtaskRow({
  task,
  subtask,
  onToggleSubtask,
  onRoadmapAskAi,
}: RoadmapSubtaskRowProps) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border p-3 transition-colors duration-200 ${
        subtask.completed
          ? 'border-[#cad6a4]/40 bg-[#a7b785]/12 text-[#eef4de]'
          : 'border-white/10 bg-[#0d182d] text-slate-200 hover:border-[#a7b785]/40'
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleSubtask?.(subtask.id);
        }}
        className="flex items-center gap-3 flex-1 text-left cursor-pointer min-w-0"
      >
        {subtask.completed ? (
          <CheckCircle2 size={18} className="shrink-0 text-[#cad6a4]" />
        ) : (
          <Circle size={18} className="shrink-0 text-slate-500 hover:text-[#cad6a4] transition" />
        )}
        <span
          className={`text-xs sm:text-sm font-medium truncate ${
            subtask.completed ? 'text-slate-400 line-through' : 'text-slate-100'
          }`}
        >
          {subtask.title}
        </span>
      </button>

      <a
        href={buildYoutubeSearchUrl(subtask.title, task.title)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title={`Search YouTube for ${subtask.title}`}
        aria-label={`Search YouTube for ${subtask.title}`}
        className="shrink-0 rounded-lg border border-white/10 bg-[#091224] p-1.5 transition hover:border-red-400/50 hover:bg-red-500/10"
      >
        <YoutubeIcon className="h-4 w-4" />
      </a>

      {onRoadmapAskAi && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRoadmapAskAi({ type: 'subtask', task, subtask });
          }}
          title={`Ask AI about ${subtask.title}`}
          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#cad6a4]/35 bg-[#a7b785]/12 px-2 py-1 text-[10px] font-bold text-[#cad6a4] transition hover:border-[#cad6a4] hover:bg-[#a7b785]/22 cursor-pointer"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>Ask AI</span>
        </button>
      )}
    </div>
  );
}
