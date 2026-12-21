import type { RoadmapResponse } from './api';
import { computeTaskProgress } from './taskProgress';

export type RoadmapTrackStatus = 'not-started' | 'in-progress' | 'completed';

export interface RoadmapProgressSummary {
  completedSubtasks: number;
  totalSubtasks: number;
  percentage: number;
  status: RoadmapTrackStatus;
  statusLabel: 'Not started' | 'In progress' | 'Completed';
}

export function computeRoadmapProgress(roadmap: RoadmapResponse): RoadmapProgressSummary {
  const tasks = Array.isArray(roadmap.tasks) ? roadmap.tasks : [];

  let totalSubtasks = 0;
  let completedSubtasks = 0;
  for (const task of tasks) {
    const progress = computeTaskProgress(task.subtasks);
    totalSubtasks += progress.total;
    completedSubtasks += progress.completed;
  }

  if (totalSubtasks === 0 && tasks.length > 0) {
    totalSubtasks = tasks.length;
    completedSubtasks = tasks.filter((task) => task.status === 'completed').length;
  }

  const percentage =
    totalSubtasks === 0 ? 0 : Math.round((completedSubtasks / totalSubtasks) * 100);

  let status: RoadmapTrackStatus = 'not-started';
  let statusLabel: RoadmapProgressSummary['statusLabel'] = 'Not started';

  if (totalSubtasks > 0 && completedSubtasks >= totalSubtasks) {
    status = 'completed';
    statusLabel = 'Completed';
  } else if (completedSubtasks > 0) {
    status = 'in-progress';
    statusLabel = 'In progress';
  }

  return {
    completedSubtasks,
    totalSubtasks,
    percentage,
    status,
    statusLabel,
  };
}
