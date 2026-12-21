import { Check, ChevronDown, ChevronUp, Cpu } from 'lucide-react';
import type { RoadmapResponse } from '../../lib/api';
import type { RoadmapProgressSummary } from '../../lib/roadmapProgress';

export const DESKTOP_SVG_WIDTH = 680;
export const DESKTOP_SVG_CENTER_X = DESKTOP_SVG_WIDTH / 2;

export interface TrackPathCardProps {
  roadmap: RoadmapResponse;
  progress: RoadmapProgressSummary;
  isCurrent: boolean;
  isExpanded: boolean;
  offsetX: number;
  cardOnLeft: boolean;
  onToggleExpand: () => void;
}

function TrackProgressBar({
  progress,
  isCurrent,
  isCompleted,
  isInProgress,
  showChevron,
  isExpanded,
}: {
  progress: RoadmapProgressSummary;
  isCurrent: boolean;
  isCompleted: boolean;
  isInProgress: boolean;
  showChevron?: boolean;
  isExpanded: boolean;
}) {
  return (
    <div className="mt-2.5 flex items-center gap-2.5">
      <span
        className={`text-[11px] font-mono font-bold shrink-0 ${
          isCompleted
            ? 'text-emerald-300'
            : isCurrent
              ? 'text-[#cad6a4]'
              : isInProgress
                ? 'text-amber-200'
                : 'text-slate-400'
        }`}
      >
        {progress.percentage}%
      </span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800/90">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isCompleted ? 'bg-emerald-400' : isCurrent ? 'bg-[#cad6a4]' : 'bg-amber-300'
          }`}
          style={{ width: `${progress.percentage}%` }}
        />
      </div>
      {showChevron &&
        (isExpanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[#cad6a4]" aria-hidden="true" />
        ) : (
          <ChevronDown
            className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-[#cad6a4]"
            aria-hidden="true"
          />
        ))}
    </div>
  );
}

export function TrackPathConnector({
  offsetX,
  nextOffsetX,
  isCompleted,
}: {
  offsetX: number;
  nextOffsetX: number;
  isCompleted: boolean;
}) {
  const pathD = `M ${DESKTOP_SVG_CENTER_X + offsetX} 0 C ${DESKTOP_SVG_CENTER_X + offsetX} 28, ${DESKTOP_SVG_CENTER_X + nextOffsetX} 28, ${DESKTOP_SVG_CENTER_X + nextOffsetX} 56`;

  return (
    <>
      <div className="hidden md:flex justify-center w-full" aria-hidden="true">
        <svg
          className="h-14 w-[680px] overflow-visible pointer-events-none"
          viewBox={`0 0 ${DESKTOP_SVG_WIDTH} 56`}
          fill="none"
        >
          {isCompleted && (
            <path
              d={pathD}
              stroke="rgba(74, 222, 128, 0.25)"
              strokeWidth="12"
              strokeLinecap="round"
            />
          )}
          <path
            d={pathD}
            stroke={isCompleted ? '#4ade80' : 'rgba(148, 163, 184, 0.28)'}
            strokeWidth={isCompleted ? '5' : '4'}
            strokeDasharray={isCompleted ? undefined : '7 7'}
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex md:hidden w-full pl-[42px]" aria-hidden="true">
        <span
          className={`block h-6 w-1 rounded-full ${
            isCompleted ? 'bg-emerald-400/80' : 'bg-slate-700/70'
          }`}
        />
      </div>
    </>
  );
}

export function TrackPathCard({
  roadmap,
  progress,
  isCurrent,
  isExpanded,
  offsetX,
  cardOnLeft,
  onToggleExpand,
}: TrackPathCardProps) {
  const isCompleted = progress.status === 'completed';
  const isInProgress = progress.status === 'in-progress';
  const TrackIcon = isCompleted ? Check : Cpu;

  const ariaLabel = `${isExpanded ? 'Collapse' : 'Expand'} ${roadmap.title} roadmap — ${progress.statusLabel}, ${progress.percentage}% complete (${progress.completedSubtasks} of ${progress.totalSubtasks} subtasks)`;

  const cardSurfaceClass = isExpanded
    ? 'border-[#cad6a4] bg-[#0e1b33] shadow-xl shadow-[#cad6a4]/15'
    : isCurrent
      ? 'border-[#cad6a4]/55 bg-[#0c172b]/95 shadow-xl shadow-[#cad6a4]/10 group-hover:border-[#cad6a4]'
      : isCompleted
        ? 'border-emerald-500/35 bg-[#08171c]/90 group-hover:border-emerald-400/65'
        : 'border-slate-700/60 bg-[#091326]/90 group-hover:border-[#a7b785]/50';

  const medallionSurfaceClass = isCompleted
    ? 'border-emerald-300/60 bg-linear-to-b from-emerald-400 to-emerald-600 text-[#04140b] shadow-[0_6px_0_#15803d,0_10px_22px_rgba(34,197,94,0.28)]'
    : isCurrent
      ? 'border-[#e4edd0]/70 bg-linear-to-b from-[#cad6a4] to-[#8d9e6e] text-[#08100a] shadow-[0_6px_0_#59683f,0_12px_26px_rgba(202,214,164,0.3)]'
      : isInProgress
        ? 'border-amber-300/45 bg-linear-to-b from-[#1a2944] to-[#101c33] text-[#e4edd0] shadow-[0_6px_0_#091020]'
        : 'border-slate-600/60 bg-linear-to-b from-[#162238] to-[#0d1729] text-slate-300 shadow-[0_6px_0_#080e1a]';

  const ringStroke = isCompleted
    ? '#4ade80'
    : isCurrent
      ? '#cad6a4'
      : isInProgress
        ? '#d8b27c'
        : 'transparent';

  return (
    <>
      {/* Desktop Winding Track Row */}
      <div className="hidden md:flex w-full justify-center py-2">
        <div
          className="relative flex items-center"
          style={{ transform: `translateX(${offsetX}px)` }}
        >
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={ariaLabel}
            aria-expanded={isExpanded}
            aria-current={isCurrent ? 'step' : undefined}
            data-roadmap-id={roadmap.id}
            className="group relative flex items-center focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-[#cad6a4] rounded-3xl cursor-pointer"
          >
            <div className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center">
              {isCurrent && (
                <span
                  aria-hidden="true"
                  className="absolute -inset-2 rounded-full border-2 border-[#cad6a4]/60 bg-[#cad6a4]/10 animate-pulse motion-reduce:animate-none"
                />
              )}

              <svg
                aria-hidden="true"
                className="absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 88 88"
              >
                <circle
                  cx="44"
                  cy="44"
                  r="40"
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth="5"
                />
                <circle
                  cx="44"
                  cy="44"
                  r="40"
                  fill="none"
                  stroke={ringStroke}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 40}
                  strokeDashoffset={2 * Math.PI * 40 * (1 - progress.percentage / 100)}
                  className="transition-all duration-500"
                />
              </svg>

              <span
                className={`relative flex h-[68px] w-[68px] items-center justify-center rounded-full border transition-transform duration-150 group-hover:scale-105 group-active:translate-y-0.5 motion-reduce:transition-none ${medallionSurfaceClass}`}
              >
                <TrackIcon className="h-7 w-7 stroke-[2.2]" aria-hidden="true" />
              </span>
            </div>

            <div
              className={`absolute top-1/2 -translate-y-1/2 w-[264px] rounded-2xl border px-4 py-3 text-left transition-all duration-200 ${
                cardOnLeft ? 'right-[104px]' : 'left-[104px]'
              } ${cardSurfaceClass}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 text-sm font-bold leading-snug text-slate-100 group-hover:text-white">
                  {roadmap.title}
                </h3>
                <span className="text-[11px] font-mono text-slate-400 shrink-0 pt-0.5">
                  {progress.completedSubtasks}/{progress.totalSubtasks}
                </span>
              </div>

              <TrackProgressBar
                progress={progress}
                isCurrent={isCurrent}
                isCompleted={isCompleted}
                isInProgress={isInProgress}
                showChevron
                isExpanded={isExpanded}
              />
            </div>
          </button>
        </div>
      </div>

      {/* Mobile Track Card */}
      <div className="w-full md:hidden">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-label={ariaLabel}
          aria-expanded={isExpanded}
          aria-current={isCurrent ? 'step' : undefined}
          data-roadmap-id={roadmap.id}
          className={`group relative flex w-full items-center gap-4 rounded-2xl border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#cad6a4] cursor-pointer ${cardSurfaceClass}`}
        >
          <span
            className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border ${medallionSurfaceClass}`}
          >
            <TrackIcon className="h-6 w-6 stroke-[2.2]" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold leading-snug text-slate-100">{roadmap.title}</h3>
              <span className="text-[11px] font-mono text-slate-400 shrink-0 pt-0.5">
                {progress.completedSubtasks}/{progress.totalSubtasks}
              </span>
            </div>

            <TrackProgressBar
              progress={progress}
              isCurrent={isCurrent}
              isCompleted={isCompleted}
              isInProgress={isInProgress}
              isExpanded={isExpanded}
            />
          </div>

          {isExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#cad6a4]" aria-hidden="true" />
          ) : (
            <ChevronDown
              className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#cad6a4]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    </>
  );
}
