import { defineComponent } from '@openuidev/react-lang';
import { z } from 'zod/v4';
import {
  NonEmptyStringSchema,
  RoadmapSubtasksArraySchema,
  RoadmapTaskResourcesSchema,
} from './schemas';

export const RoadmapTask = defineComponent({
  name: 'RoadmapTask',
  description: 'A single task inside a RoadmapTrack with 2 to 4 concrete subtasks and official documentation resources.',
  props: z.object({
    id: NonEmptyStringSchema.describe('Short unique slug, e.g. py-fundamentals'),
    title: NonEmptyStringSchema.describe('Concise task title, e.g. Python Fundamentals'),
    tag: NonEmptyStringSchema.describe('Short uppercase tag, e.g. PYTHON or FASTAPI'),
    category: NonEmptyStringSchema.describe('Domain category, e.g. Backend, AI, Data'),
    subtasks: RoadmapSubtasksArraySchema.describe('2 to 4 actionable subtasks for this task'),
    resources: RoadmapTaskResourcesSchema.optional().describe(
      'Official documentation/article URLs and optional direct famous technical video links for this task',
    ),
  }),
  component: ({ props }) => (
    <div className="rounded-xl border border-[#a7b785]/25 bg-[#0a1324] px-4 py-3">
      <p className="text-xs font-bold text-white">{props.title}</p>
      <p className="text-[11px] text-slate-400">{(props.subtasks ?? []).length} subtasks</p>
    </div>
  ),
});

export const RoadmapTrack = defineComponent({
  name: 'RoadmapTrack',
  description: 'A complete career roadmap track containing 3 to 6 ordered RoadmapTask items.',
  props: z.object({
    id: NonEmptyStringSchema.describe('Short unique track slug, e.g. python-core-track'),
    title: NonEmptyStringSchema.describe('Track title, e.g. Python Core Track'),
    description: NonEmptyStringSchema.describe('1-sentence summary of this track'),
    tasks: z
      .array(RoadmapTask.ref)
      .min(3)
      .max(6)
      .describe('3 to 6 ordered RoadmapTask items in this track'),
  }),
  component: ({ props, renderNode }) => (
    <div className="rounded-2xl border border-[#cad6a4]/30 bg-[#091224]/95 p-4 space-y-3">
      <div>
        <h3 className="text-sm font-bold text-white">{props.title}</h3>
        <p className="text-xs text-slate-400">{props.description}</p>
      </div>
      <div className="space-y-2">{renderNode(props.tasks)}</div>
    </div>
  ),
});
