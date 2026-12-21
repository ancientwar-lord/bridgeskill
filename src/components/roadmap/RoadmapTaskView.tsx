import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Book, ChevronDown, ChevronUp, HelpCircle, Rocket, Sparkles, Trophy } from 'lucide-react';
import type { RoadmapTaskData } from '../../lib/api';
import { computeTaskProgress } from '../../lib/taskProgress';
import { resolveTaskResources } from '../../lib/taskResources';
import { ResourcesDialogView } from './ResourcesDialogView';
import { SubtaskList, type RoadmapAskAiHandler } from './SubtaskList';

function CircularProgressRing({
  percentage,
  isCompleted,
  children,
}: {
  percentage: number;
  isCompleted: boolean;
  children: ReactNode;
}) {
  const size = 96;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center w-20 h-20 md:w-24 md:h-24">
      <svg className="w-full h-full -rotate-90 transform" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(167, 183, 133, 0.16)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={
            isCompleted
              ? '#cad6a4'
              : percentage > 0
                ? '#d8b27c'
                : 'rgba(148, 163, 184, 0.25)'
          }
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          className="transition-all duration-700 ease-out"
        />
      </svg>

      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export interface RoadmapTaskViewProps {
  task: RoadmapTaskData;
  index: number;
  isExpanded: boolean;
  onToggle: () => void;
  onToggleSubtask?: (subtaskId: string) => void;
  onRoadmapAskAi?: RoadmapAskAiHandler;
  onRoadmapQuiz?: (task: RoadmapTaskData) => void;
}

export function RoadmapTaskView({
  task,
  index,
  isExpanded,
  onToggle,
  onToggleSubtask,
  onRoadmapAskAi,
  onRoadmapQuiz,
}: RoadmapTaskViewProps) {
  const [offset, setOffset] = useState(0);
  const [showResources, setShowResources] = useState(false);
  const resolvedResources = useMemo(() => resolveTaskResources(task), [task]);

  const { total, completed, percentage, status } = computeTaskProgress(task.subtasks);
  const isCompleted = status === 'completed';
  const Icon = isCompleted ? Trophy : Rocket;

  useEffect(() => {
    const calculatePosition = () => {
      const cycleIndex = index % 6;
      let indentationMultiplier = 0;

      if (cycleIndex === 1 || cycleIndex === 2) indentationMultiplier = -1;
      else if (cycleIndex === 4 || cycleIndex === 5) indentationMultiplier = 1;

      const isMobile = window.innerWidth < 768;
      const baseUnit = isMobile ? window.innerWidth / 8 : 78;
      setOffset(indentationMultiplier * baseUnit);
    };

    calculatePosition();
    window.addEventListener('resize', calculatePosition);
    return () => window.removeEventListener('resize', calculatePosition);
  }, [index]);

  const isTextOnRight = offset <= 0;

  return (
    <div className="relative z-10 mb-9 flex flex-col items-center">
      {index !== 0 && (
        <div className="absolute -top-12 -z-10 h-12 w-0.5 bg-[#a7b785]/25" />
      )}

      <div
        className="relative group cursor-pointer transition-transform duration-500 ease-in-out"
        style={{ transform: `translateX(${offset}px)` }}
        onClick={onToggle}
      >
        {/* Floating Task Card */}
        <div
          className={`absolute top-3 w-52 sm:w-64 flex flex-col justify-center ${
            isTextOnRight ? 'left-24 sm:left-28 text-left' : 'right-24 sm:right-28 text-right'
          } transition-all duration-300`}
        >
          <div
            className={`rounded-2xl border bg-[#0c1628]/90 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-lg backdrop-blur-md transition-all ${
              isExpanded
                ? 'border-[#cad6a4] ring-2 ring-[#cad6a4]/25 bg-[#111f35]'
                : 'border-[#a7b785]/22 hover:border-[#cad6a4]/55'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowResources(true);
              }}
              className={`absolute ${isTextOnRight ? 'right-2.5 top-2.5' : 'left-2.5 top-2.5'} p-1 rounded-lg transition-colors cursor-pointer hover:bg-[#a7b785]/18 text-[#cad6a4]`}
              title="View official docs & articles"
              aria-label={`View official docs and articles for ${task.title}`}
            >
              <Book className="h-4 w-4" />
            </button>

            <h3
              className={`text-xs sm:text-sm font-bold leading-tight text-white ${
                isTextOnRight ? 'pr-6' : 'pl-6'
              }`}
            >
              {task.title}
            </h3>

            <div
              className={`mt-2 flex items-center gap-2 flex-wrap ${
                isTextOnRight ? 'justify-start' : 'justify-end'
              }`}
            >
              {task.tag && (
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#cad6a4]/75">
                  {task.tag}
                </span>
              )}
              <span className="text-[10px] font-mono text-slate-400">
                {completed}/{total}
              </span>
              {onRoadmapAskAi && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRoadmapAskAi({ type: 'task', task });
                  }}
                  title={`Ask AI about this task: ${task.title}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[#cad6a4]/40 bg-[#a7b785]/14 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#cad6a4] transition hover:border-[#cad6a4] hover:bg-[#a7b785]/25 cursor-pointer"
                >
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>Ask AI</span>
                </button>
              )}
              {onRoadmapQuiz && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRoadmapQuiz(task);
                  }}
                  title={`Take an interactive quiz on ${task.title}`}
                  className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-sky-200 transition hover:border-sky-300 hover:bg-sky-500/22 cursor-pointer"
                >
                  <HelpCircle className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>Quiz</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Circular Progress Ring */}
        <div className="z-20 h-20 w-20 rounded-full bg-[#091224] border border-[#a7b785]/25 shadow-xl transition-transform duration-300 hover:scale-105 md:h-24 md:w-24">
          <CircularProgressRing percentage={percentage} isCompleted={isCompleted}>
            <div
              className={`w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                isCompleted
                  ? isExpanded
                    ? 'border-[#cad6a4] bg-[#a7b785]/28'
                    : 'border-[#cad6a4]/75 bg-[#a7b785]/16'
                  : isExpanded
                    ? 'border-[#d8b27c] bg-[#d8b27c]/20'
                    : 'border-slate-700 bg-[#0c1628]'
              }`}
            >
              <Icon
                className={`w-7 h-7 md:w-8 md:h-8 transition-colors ${
                  isCompleted
                    ? 'text-[#cad6a4]'
                    : isExpanded
                      ? 'text-[#d8b27c]'
                      : 'text-slate-400'
                }`}
              />
            </div>
          </CircularProgressRing>

          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-slate-400">
            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </div>
      </div>

      {/* Expandable Subtasks Drawer */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            key={`subtasks-${task.id}`}
            initial={{ opacity: 0, scale: 0.92, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: -12 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'top center' }}
            className="w-full"
          >
            <SubtaskList
              task={task}
              onToggleSubtask={onToggleSubtask}
              onRoadmapAskAi={onRoadmapAskAi}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <ResourcesDialogView
        open={showResources}
        title={task.title}
        resources={resolvedResources}
        onClose={() => setShowResources(false)}
      />
    </div>
  );
}
