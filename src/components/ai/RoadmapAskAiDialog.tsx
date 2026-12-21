import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Renderer, type ActionEvent, type OpenUIError } from '@openuidev/react-lang';
import { AlertTriangle, BookOpen, RotateCcw } from 'lucide-react';
import { readNdjsonResponse } from '../../lib/ndjsonReader';
import { bridgeSkillParser } from '../../lib/openui';
import { OPENUI_ROUTES } from '../../lib/openuiRoutes';
import {
  roadmapAskAiLibrary,
  validateRoadmapAskAiResponse,
} from '../../lib/roadmapAskAiLibrary';
import {
  buildRoadmapAskAiCacheKey,
  clearCachedRoadmapAskAi,
  loadCachedRoadmapAskAi,
  saveCachedRoadmapAskAi,
  type CachedRoadmapAskAiEntry,
} from '../../lib/roadmapAskAiStorage';
import type { PrepStorageWriteResult, StoredPrepItem } from '../../lib/prepStorage';
import { RoadmapAskAiActionContext } from '../openui/RoadmapAskAiActionContext';
import type { RoadmapAskAiPracticePayload } from '../openui/views/RoadmapAskAiPracticeView';
import { BoatWaveLoader } from '../onboarding/BoatWaveLoader';
import { AiResultDialogView } from '../ui/AiResultDialogView';
import { OpenUIErrorBoundary } from '../ui/OpenUIErrorBoundary';

export interface RoadmapAskAiRequest {
  id: string;
  roadmapId: string;
  type: 'task' | 'subtask';
  itemId: string;
  roadmapTitle: string;
  taskTitle: string;
  subtaskTitle?: string;
  subtasks?: string[];
}

export interface RoadmapAskAiDialogProps {
  request: RoadmapAskAiRequest | null;
  prepItems?: StoredPrepItem[];
  onSavePrepItem?: (
    item: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>,
  ) => PrepStorageWriteResult;
  onAttemptQuiz?: (quiz: RoadmapAskAiPracticePayload, sourceTitle: string) => void;
  onNavigatePrep?: () => void;
  onClose: () => void;
}

function loadValidatedCache(askAiCacheKey: string): CachedRoadmapAskAiEntry | null {
  const cached = loadCachedRoadmapAskAi(askAiCacheKey);
  if (!cached) return null;
  const check = validateRoadmapAskAiResponse(cached.content);
  if (!check.isValid) {
    clearCachedRoadmapAskAi(askAiCacheKey);
    return null;
  }
  return cached;
}

function RoadmapAskAiRunner({
  request,
  prepItems = [],
  onSavePrepItem,
  onAttemptQuiz,
  onNavigatePrep,
  onClose,
}: Omit<RoadmapAskAiDialogProps, 'request'> & { request: RoadmapAskAiRequest }) {
  const askAiCacheKey = buildRoadmapAskAiCacheKey(request.roadmapId, request.type, request.itemId);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [cachedEntry, setCachedEntry] = useState<CachedRoadmapAskAiEntry | null>(() =>
    loadValidatedCache(askAiCacheKey),
  );
  const [streamedText, setStreamedText] = useState('');
  const [isStreaming, setIsStreaming] = useState(() => !cachedEntry);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [runtimeRenderFailed, setRuntimeRenderFailed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [runCounter, setRunCounter] = useState(0);

  const title = request.subtaskTitle ?? request.taskTitle;
  const subtitle = request.subtaskTitle
    ? `${request.roadmapTitle} · ${request.taskTitle}`
    : request.roadmapTitle;

  const abortActiveStream = useCallback(() => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  /**
   * Single stream-start owner for Roadmap Ask AI.
   */
  const startFreshStream = useCallback(async () => {
    abortActiveStream();
    const myRequestId = requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setCachedEntry(null);
    setStreamedText('');
    setStreamError(null);
    setRuntimeRenderFailed(false);
    setActionError(null);
    setIsStreaming(true);
    setRunCounter((c) => c + 1);

    const bodyPayload: Record<string, unknown> = {
      targetType: request.type,
      roadmapTitle: request.roadmapTitle,
      taskTitle: request.taskTitle,
    };
    if (request.subtaskTitle) bodyPayload.subtaskTitle = request.subtaskTitle;
    if (request.subtasks && request.subtasks.length > 0) bodyPayload.subtasks = request.subtasks;

    try {
      const res = await fetch(OPENUI_ROUTES.askAi, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;

      if (!res.ok || !res.body) {
        let detail = `Ask AI request failed (${res.status})`;
        try {
          const errJson = (await res.json()) as { detail?: string };
          if (errJson?.detail) detail = errJson.detail;
        } catch {
          // ignore non-JSON body
        }
        setStreamError(detail);
        return;
      }

      const accumulated = await readNdjsonResponse(res, {
        signal: controller.signal,
        shouldStop: () => requestIdRef.current !== myRequestId,
        onText: (nextText) => {
          if (requestIdRef.current === myRequestId && !controller.signal.aborted) {
            setStreamedText(nextText);
          }
        },
      });

      if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;

      const validation = validateRoadmapAskAiResponse(accumulated);
      if (!validation.isValid) {
        setStreamError(
          validation.fatalErrors[0] ||
            'The AI response did not pass strict OpenUI validation. Please retry.',
        );
        return;
      }

      saveCachedRoadmapAskAi({
        key: askAiCacheKey,
        content: accumulated,
      });
    } catch (err) {
      if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;
      setStreamError(
        err instanceof Error ? err.message : 'Could not load AI explanation right now.',
      );
    } finally {
      if (requestIdRef.current === myRequestId) {
        setIsStreaming(false);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    }
  }, [abortActiveStream, askAiCacheKey, request]);

  // StrictMode-safe initial fetch on mount if no valid cache entry exists
  useEffect(() => {
    if (cachedEntry) return;
    const timer = window.setTimeout(() => {
      void startFreshStream();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      abortActiveStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.id]);

  // Abort active stream on unmount
  useEffect(() => () => abortActiveStream(), [abortActiveStream]);

  const activeOpenUiSource = cachedEntry ? cachedEntry.content : streamedText;

  // Keep BoatWaveLoader visible until the first real streamed Ask AI component has renderable content
  const hasStreamedComponent = useMemo(() => {
    if (cachedEntry) return true;
    if (!streamedText.trim()) return false;
    try {
      const parsed = bridgeSkillParser.parse(streamedText);
      const root = parsed.root as unknown as {
        typeName?: string;
        props?: { children?: Array<{ typeName?: string; props?: { items?: unknown[] } }> };
      } | null;
      if (!root || root.typeName !== 'OpenUIWrapper' || !Array.isArray(root.props?.children)) {
        return false;
      }
      return root.props.children.some((child) => {
        if (child?.typeName !== 'RoadmapAskAiResponseBlock') return false;
        const items = child.props?.items;
        if (!Array.isArray(items) || items.length === 0) return false;
        return items.some((rawItem) => {
          if (!rawItem || typeof rawItem !== 'object') return false;
          const item = rawItem as { typeName?: string; props?: Record<string, unknown> };
          const p = item.props ?? {};
          if (item.typeName === 'RoadmapAskAiConceptItem') {
            return (
              (typeof p.conceptTitle === 'string' && p.conceptTitle.trim().length > 0) ||
              (typeof p.summary === 'string' && p.summary.trim().length > 0)
            );
          }
          if (item.typeName === 'RoadmapAskAiDiagramItem') {
            return typeof p.title === 'string' && p.title.trim().length > 0;
          }
          if (item.typeName === 'RoadmapAskAiCodeItem') {
            return typeof p.code === 'string' && p.code.trim().length > 0;
          }
          if (item.typeName === 'RoadmapAskAiPracticeItem') {
            return typeof p.title === 'string' && p.title.trim().length > 0;
          }
          return false;
        });
      });
    } catch {
      return false;
    }
  }, [cachedEntry, streamedText]);

  const completedValidation = useMemo(() => {
    if (isStreaming || !activeOpenUiSource.trim()) return null;
    return validateRoadmapAskAiResponse(activeOpenUiSource);
  }, [activeOpenUiSource, isStreaming]);

  const isFailed =
    Boolean(streamError) ||
    runtimeRenderFailed ||
    (!isStreaming && !cachedEntry && (!completedValidation || !completedValidation.isValid));

  const actionsEnabled = Boolean(!isStreaming && !isFailed && completedValidation?.isValid);

  const savedItemIds = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of prepItems) {
      if (
        entry.roadmapId === request.roadmapId &&
        entry.targetType === request.type &&
        entry.targetItemId === request.itemId
      ) {
        ids.add(entry.payload.itemId);
      }
    }
    return ids;
  }, [prepItems, request.itemId, request.roadmapId, request.type]);

  const handleFatalRenderCrash = useCallback(() => {
    clearCachedRoadmapAskAi(askAiCacheKey);
    setCachedEntry(null);
    setRuntimeRenderFailed(true);
  }, [askAiCacheKey]);

  const handleRendererError = useCallback(
    (errors: OpenUIError[]) => {
      if (!errors || errors.length === 0 || isStreaming) return;
      const fatal = errors.filter((err) => {
        const msg = err.message || String(err);
        const code = (err as { code?: string }).code ?? '';
        return code !== 'warning' && !/^warning:/i.test(msg);
      });
      if (fatal.length > 0) {
        handleFatalRenderCrash();
      }
    },
    [handleFatalRenderCrash, isStreaming],
  );

  const handleOpenUIAction = useCallback(
    (event: ActionEvent) => {
      setActionError(null);
      if (!actionsEnabled || !completedValidation?.isValid) {
        setActionError('Wait for the response to finish validating before saving or attempting.');
        return;
      }

      const params = (event.params ?? {}) as Record<string, unknown>;
      const rawItemId = typeof params.itemId === 'string' ? params.itemId.trim() : '';
      if (!rawItemId) {
        setActionError('Action rejected: missing item identifier.');
        return;
      }

      const canonicalItem = completedValidation.itemsById[rawItemId];
      if (!canonicalItem) {
        setActionError(`Action rejected: unknown item "${rawItemId}".`);
        return;
      }

      if (event.type === 'save_prep_item') {
        if (!onSavePrepItem) return;
        const result = onSavePrepItem({
          kind: canonicalItem.kind,
          roadmapId: request.roadmapId,
          targetType: request.type,
          targetItemId: request.itemId,
          sourceTitle: `${request.roadmapTitle} · ${title}`,
          payload: canonicalItem.payload,
        } as Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>);

        if (!result.ok) {
          setActionError(result.error || 'Could not save item to Prep.');
        }
        return;
      }

      if (event.type === 'attempt_practice_quiz') {
        if (canonicalItem.kind !== 'quiz') {
          setActionError('Selected item is not a practice quiz.');
          return;
        }
        onAttemptQuiz?.(canonicalItem.payload, `${request.roadmapTitle} · ${title}`);
        return;
      }

      setActionError(`Unsupported action "${String(event.type)}".`);
    },
    [
      actionsEnabled,
      completedValidation,
      onAttemptQuiz,
      onSavePrepItem,
      request.itemId,
      request.roadmapId,
      request.roadmapTitle,
      request.type,
      title,
    ],
  );

  const handleClose = () => {
    abortActiveStream();
    onClose();
  };

  const handleRetry = () => {
    clearCachedRoadmapAskAi(askAiCacheKey);
    void startFreshStream();
  };

  const showLoader = isStreaming && !hasStreamedComponent && !isFailed;

  useEffect(() => {
    if (!showLoader) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLoader]);

  if (showLoader) {
    return (
      <BoatWaveLoader
        overlay
        title={`Preparing ${title} notes...`}
        onCancel={handleClose}
      />
    );
  }

  return (
    <AiResultDialogView
      open
      title={`${title} notes`}
      subtitle={subtitle}
      badge=""
      icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
      onClose={handleClose}
      autoScrollEnabled={isStreaming && !cachedEntry}
      autoScrollTrigger={activeOpenUiSource.length}
    >
      <div className="space-y-4">
        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200"
          >
            {actionError}
          </div>
        )}

        {isFailed ? (
          <div className="rounded-2xl border border-amber-400/35 bg-[#12101a]/95 p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-white">Could not load AI explanation</h3>
                <p className="mt-1 text-xs text-slate-300">
                  {streamError ||
                    completedValidation?.fatalErrors[0] ||
                    'The AI response did not pass OpenUI validation.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <RoadmapAskAiActionContext.Provider
            value={{
              actionsEnabled,
              savedItemIds,
              onViewPrep: onNavigatePrep
                ? () => {
                    handleClose();
                    onNavigatePrep();
                  }
                : undefined,
            }}
          >
            <OpenUIErrorBoundary
              resetKey={`${request.id}-${runCounter}`}
              onCrash={handleFatalRenderCrash}
            >
              <Renderer
                response={activeOpenUiSource}
                library={roadmapAskAiLibrary}
                isStreaming={cachedEntry ? false : isStreaming}
                onAction={handleOpenUIAction}
                onError={handleRendererError}
              />
            </OpenUIErrorBoundary>
          </RoadmapAskAiActionContext.Provider>
        )}
      </div>
    </AiResultDialogView>
  );
}

export function RoadmapAskAiDialog(props: RoadmapAskAiDialogProps) {
  if (!props.request) return null;
  return <RoadmapAskAiRunner key={props.request.id} {...props} request={props.request} />;
}
