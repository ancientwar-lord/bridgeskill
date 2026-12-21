export interface ReadNdjsonResponseOptions {
  signal?: AbortSignal;
  shouldStop?: () => boolean;
  onText?: (accumulatedText: string, delta: string) => void;
}

interface NdjsonChunkShape {
  error?: { message?: string };
  choices?: Array<{ delta?: { content?: string } }>;
}

/**
 * Shared NDJSON response reader for Roadmap Ask AI, Quiz, Onboarding Skill Gap, and Roadmap generation.
 * - Buffers partial lines across network chunks.
 * - Flushes TextDecoder and any trailing buffered line at EOF.
 * - Throws explicit errors on malformed complete lines, upstream error chunks, or AbortSignal abort.
 */
export async function readNdjsonResponse(
  response: Response,
  options: ReadNdjsonResponseOptions = {},
): Promise<string> {
  const { signal, shouldStop, onText } = options;

  if (!response.body) {
    throw new Error('Response body is missing for NDJSON stream.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  let completedNormally = false;

  const checkAborted = () => {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  };

  const processCompleteLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`Malformed NDJSON line: ${line.slice(0, 120)}`);
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Malformed NDJSON line: expected a JSON object.');
    }

    const chunk = parsed as NdjsonChunkShape;
    if (chunk.error) {
      throw new Error(chunk.error.message || 'Upstream stream interrupted.');
    }

    const delta = chunk.choices?.[0]?.delta?.content;
    if (typeof delta === 'string' && delta.length > 0) {
      accumulated += delta;
      onText?.(accumulated, delta);
    }
  };

  try {
    while (true) {
      checkAborted();
      if (shouldStop?.()) {
        return accumulated;
      }

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        checkAborted();
        if (shouldStop?.()) {
          return accumulated;
        }
        processCompleteLine(line);
      }
    }

    checkAborted();
    if (shouldStop?.()) {
      return accumulated;
    }

    // Flush decoder and process any remaining buffered line at EOF
    buffer += decoder.decode();
    if (buffer.trim().length > 0) {
      for (const tailLine of buffer.split('\n')) {
        checkAborted();
        if (shouldStop?.()) {
          return accumulated;
        }
        processCompleteLine(tailLine);
      }
    }

    completedNormally = true;
  } finally {
    if (!completedNormally) {
      try {
        await reader.cancel();
      } catch {
        // ignore cancel errors
      }
    }
    try {
      reader.releaseLock();
    } catch {
      // ignore release errors
    }
  }

  return accumulated;
}
