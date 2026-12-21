import type { RoadmapSubtaskData, RoadmapTaskData } from './api';

export interface TaskProgressSummary {
  completed: number;
  total: number;
  percentage: number;
  status: RoadmapTaskData['status'];
}

export function computeTaskProgress(
  subtasks: ReadonlyArray<Pick<RoadmapSubtaskData, 'completed'>> | undefined,
): TaskProgressSummary {
  const list = Array.isArray(subtasks) ? subtasks : [];
  const total = list.length;
  const completed = list.filter((s) => s.completed).length;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  const status: RoadmapTaskData['status'] =
    percentage === 100 ? 'completed' : percentage > 0 ? 'in-progress' : 'pending';

  return { completed, total, percentage, status };
}
