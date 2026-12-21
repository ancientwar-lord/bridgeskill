import { describe, expect, it } from 'vitest';
import { readNdjsonResponse } from '../ndjsonReader';
import { buildRoadmapPreviewSignature } from '../streamRoadmapOpenUI';
import type { RoadmapResponse } from '../api';

function makeResponse(chunks: string[], onCancel?: () => void): Response {
  const encoder = new TextEncoder();
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(encoder.encode(chunks[index]));
        index += 1;
      } else {
        controller.close();
      }
    },
    cancel() {
      onCancel?.();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'application/x-ndjson' },
  });
}

describe('readNdjsonResponse (Shared NDJSON Reader)', () => {
  it('reassembles a JSON line split across two network chunks', async () => {
    const fullLine = JSON.stringify({ choices: [{ delta: { content: 'Split Chunk OK' } }] });
    const mid = Math.floor(fullLine.length / 2);
    const updates: string[] = [];

    const text = await readNdjsonResponse(
      makeResponse([fullLine.slice(0, mid), `${fullLine.slice(mid)}\n`]),
      { onText: (acc) => updates.push(acc) },
    );

    expect(text).toBe('Split Chunk OK');
    expect(updates).toEqual(['Split Chunk OK']);
  });

  it('processes the last buffered line even without a trailing newline at EOF', async () => {
    const line1 = JSON.stringify({ choices: [{ delta: { content: 'Part 1 ' } }] });
    const line2 = JSON.stringify({ choices: [{ delta: { content: 'Part 2' } }] });

    const text = await readNdjsonResponse(makeResponse([`${line1}\n`, line2]));
    expect(text).toBe('Part 1 Part 2');
  });

  it('throws on a complete malformed NDJSON line and cancels the reader', async () => {
    const good = JSON.stringify({ choices: [{ delta: { content: 'ok' } }] });
    let cancelled = false;

    await expect(
      readNdjsonResponse(
        makeResponse([`${good}\n{broken-json\n`, `${good}\n`], () => {
          cancelled = true;
        }),
      ),
    ).rejects.toThrow(/Malformed NDJSON line/i);
    expect(cancelled).toBe(true);
  });

  it('throws immediately on an error chunk without emitting trailing deltas and cancels the reader', async () => {
    const first = JSON.stringify({ choices: [{ delta: { content: 'before ' } }] });
    const errChunk = JSON.stringify({ error: { message: 'Upstream stream failed' } });
    const trailing = JSON.stringify({ choices: [{ delta: { content: 'should-not-emit' } }] });
    const updates: string[] = [];
    let cancelled = false;

    await expect(
      readNdjsonResponse(
        makeResponse([`${first}\n${errChunk}\n${trailing}\n`, `${trailing}\n`], () => {
          cancelled = true;
        }),
        { onText: (acc) => updates.push(acc) },
      ),
    ).rejects.toThrow(/Upstream stream failed/i);

    expect(updates).toEqual(['before ']);
    expect(cancelled).toBe(true);
  });

  it('cancels the reader on early shouldStop and stops emitting further deltas', async () => {
    const line1 = JSON.stringify({ choices: [{ delta: { content: 'first' } }] });
    const line2 = JSON.stringify({ choices: [{ delta: { content: 'second' } }] });
    const updates: string[] = [];
    let cancelled = false;

    const text = await readNdjsonResponse(
      makeResponse([`${line1}\n${line2}\n`, `${line2}\n`], () => {
        cancelled = true;
      }),
      {
        shouldStop: () => updates.length >= 1,
        onText: (acc) => updates.push(acc),
      },
    );

    expect(text).toBe('first');
    expect(updates).toEqual(['first']);
    expect(cancelled).toBe(true);
  });

  it('aborts cleanly and cancels the reader when AbortSignal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const line = JSON.stringify({ choices: [{ delta: { content: 'never' } }] });
    let cancelled = false;

    await expect(
      readNdjsonResponse(
        makeResponse([`${line}\n`], () => {
          cancelled = true;
        }),
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(cancelled).toBe(true);
  });
});

describe('Roadmap Preview Signature', () => {
  it('changes when task titles or subtask titles change', () => {
    const base: RoadmapResponse[] = [
      {
        id: 't1',
        title: 'Track',
        description: 'Desc',
        tasks: [
          {
            id: 'task-1',
            title: 'Initial Title',
            category: 'Core',
            subtasks: [{ id: 's1', title: 'Sub A', completed: false }],
            progressPercentage: 0,
            status: 'pending',
          },
        ],
      },
    ];

    const updated: RoadmapResponse[] = [
      {
        ...base[0],
        tasks: [
          {
            ...base[0].tasks[0],
            subtasks: [{ id: 's1', title: 'Sub A Updated', completed: false }],
          },
        ],
      },
    ];

    expect(buildRoadmapPreviewSignature(base)).not.toBe(buildRoadmapPreviewSignature(updated));
  });
});
