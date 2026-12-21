import type { createParser } from '@openuidev/react-lang';
import type { RoadmapResponse, RoadmapSubtaskData, RoadmapTaskData } from './api';
import { sanitizeTaskResources } from './taskResources';

type OpenUIParser = ReturnType<typeof createParser>;

interface ParsedElement {
  typeName?: string;
  props?: Record<string, unknown>;
}

function asNonEmptyString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Incremental live-preview extractor for streaming RoadmapTrack + RoadmapTask chunks.
 * Never synthesizes fake IDs or "Task N" titles; skips incomplete items until their real fields arrive.
 * Used ONLY for progressive `streamingDraft` rendering — final persistence requires strict `validateRoadmapResponse`.
 */
export function parseRoadmapsPreviewFromOpenUI(
  parser: OpenUIParser,
  rawText: string,
): RoadmapResponse[] {
  if (!rawText.trim()) return [];
  try {
    const parsed = parser.parse(rawText);
    const root = parsed.root as unknown as ParsedElement | null;
    if (!root || root.typeName !== 'OpenUIWrapper' || !Array.isArray(root.props?.children)) {
      return [];
    }

    const tracks: RoadmapResponse[] = [];
    for (const child of root.props.children) {
      if (!child || typeof child !== 'object') continue;
      const trackEl = child as ParsedElement;
      if (trackEl.typeName !== 'RoadmapTrack' || !trackEl.props) continue;

      const trackId = asNonEmptyString(trackEl.props.id);
      const trackTitle = asNonEmptyString(trackEl.props.title);
      if (!trackId || !trackTitle) continue;

      const trackDesc = typeof trackEl.props.description === 'string'
        ? trackEl.props.description.trim()
        : '';

      const tasks: RoadmapTaskData[] = [];
      const rawTasks = Array.isArray(trackEl.props.tasks) ? trackEl.props.tasks : [];

      for (const rawTask of rawTasks) {
        if (!rawTask || typeof rawTask !== 'object') continue;
        const taskEl = rawTask as ParsedElement;
        if (taskEl.typeName !== 'RoadmapTask' || !taskEl.props) continue;

        const taskId = asNonEmptyString(taskEl.props.id);
        const taskTitle = asNonEmptyString(taskEl.props.title);
        if (!taskId || !taskTitle) continue;

        const rawSubtasks = Array.isArray(taskEl.props.subtasks) ? taskEl.props.subtasks : [];
        const subtasks: RoadmapSubtaskData[] = [];
        for (const rawSub of rawSubtasks) {
          if (!rawSub || typeof rawSub !== 'object') continue;
          const subObj = rawSub as Record<string, unknown>;
          const subId = asNonEmptyString(subObj.id);
          const subTitle = asNonEmptyString(subObj.title);
          if (!subId || !subTitle) continue;
          subtasks.push({ id: subId, title: subTitle, completed: false });
        }

        const resources = sanitizeTaskResources(taskEl.props.resources);
        tasks.push({
          id: taskId,
          title: taskTitle,
          tag: asNonEmptyString(taskEl.props.tag) ?? undefined,
          category: asNonEmptyString(taskEl.props.category) ?? 'Core',
          ...(resources ? { resources } : {}),
          subtasks,
          progressPercentage: 0,
          status: 'pending',
        });
      }

      tracks.push({
        id: trackId,
        title: trackTitle,
        description: trackDesc,
        tasks,
      });
    }

    return tracks;
  } catch {
    return [];
  }
}
