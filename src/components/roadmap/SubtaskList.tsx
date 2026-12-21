import type { RoadmapSubtaskData, RoadmapTaskData } from '../../lib/api';
import { RoadmapSubtaskRow } from './RoadmapSubtaskRow';

export type RoadmapAskAiTarget =
  | { type: 'task'; task: RoadmapTaskData }
  | { type: 'subtask'; task: RoadmapTaskData; subtask: RoadmapSubtaskData };

export type RoadmapAskAiHandler = (target: RoadmapAskAiTarget) => void;

interface SubtaskListProps {
  task: RoadmapTaskData;
  onToggleSubtask?: (subtaskId: string) => void;
  onRoadmapAskAi?: RoadmapAskAiHandler;
}

export function SubtaskList({ task, onToggleSubtask, onRoadmapAskAi }: SubtaskListProps) {
  return (
    <div className="mx-auto mt-6 w-full max-w-lg overflow-hidden rounded-2xl border border-[#a7b785]/30 bg-[#091224] shadow-xl">
      <div className="p-3.5 space-y-2">
        {task.subtasks.map((subtask) => (
          <RoadmapSubtaskRow
            key={subtask.id}
            task={task}
            subtask={subtask}
            onToggleSubtask={onToggleSubtask}
            onRoadmapAskAi={onRoadmapAskAi}
          />
        ))}
      </div>
    </div>
  );
}
