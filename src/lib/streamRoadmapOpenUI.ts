import type { RoadmapResponse, UserContext } from './api';
import { readNdjsonResponse } from './ndjsonReader';
import { extractRoadmapsFromOpenUI } from './openui';
import { OPENUI_ROUTES } from './openuiRoutes';
import { validateRoadmapResponse, type RoadmapValidationResult } from './openuiValidators';

export interface StreamRoadmapOptions {
  prompt: string;
  existingRoadmapTitle?: string;
  userContext?: UserContext;
  signal?: AbortSignal;
  onTracksPreview: (tracks: RoadmapResponse[]) => void;
}

export interface StreamRoadmapResult {
  rawText: string;
  validation: RoadmapValidationResult;
}

export function buildRoadmapPreviewSignature(tracks: RoadmapResponse[]): string {
  return tracks
    .map((t) => {
      const taskSig = t.tasks
        .map((task) => {
          const subSig = task.subtasks.map((s) => `${s.id}:${s.title}`).join(',');
          return `${task.id}:${task.title}:${task.tag ?? ''}:${task.category}[${subSig}]`;
        })
        .join(';');
      return `${t.id}:${t.title}:${t.description}{${taskSig}}`;
    })
    .join('|');
}

/**
 * Streams roadmap tracks and tasks progressively from POST /api/roadmap/onboarding/generate-roadmap.
 */
export async function streamRoadmapsWithOpenUI({
  prompt,
  existingRoadmapTitle,
  userContext,
  signal,
  onTracksPreview,
}: StreamRoadmapOptions): Promise<StreamRoadmapResult> {
  const bodyPayload: Record<string, unknown> = { prompt };
  if (existingRoadmapTitle) bodyPayload.existingRoadmapTitle = existingRoadmapTitle;
  if (userContext) bodyPayload.userContext = userContext;

  const res = await fetch(OPENUI_ROUTES.generateRoadmap, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyPayload),
    signal,
  });

  if (!res.ok || !res.body) {
    let detail = `Roadmap generation failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { detail?: string };
      if (errJson?.detail) detail = errJson.detail;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(detail);
  }

  let lastSignature = '';

  const emitPreviewIfChanged = (accumulatedContent: string) => {
    if (signal?.aborted) return;
    const previewTracks = extractRoadmapsFromOpenUI(accumulatedContent);
    if (previewTracks.length === 0) return;

    const signature = buildRoadmapPreviewSignature(previewTracks);
    if (signature !== lastSignature) {
      lastSignature = signature;
      onTracksPreview(previewTracks);
    }
  };

  const accumulatedContent = await readNdjsonResponse(res, {
    signal,
    onText: (accumulated) => {
      emitPreviewIfChanged(accumulated);
    },
  });

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  emitPreviewIfChanged(accumulatedContent);
  const validation = validateRoadmapResponse(accumulatedContent);
  return { rawText: accumulatedContent, validation };
}
