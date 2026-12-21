import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Renderer } from '@openuidev/react-lang';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import { readNdjsonResponse } from '../../lib/ndjsonReader';
import { bridgeSkillLibrary, bridgeSkillParser } from '../../lib/openui';
import { OPENUI_ROUTES } from '../../lib/openuiRoutes';
import { validateQuizResponse } from '../../lib/openuiValidators';
import type { PrepStorageWriteResult, StoredPrepItem } from '../../lib/prepStorage';
import { BoatWaveLoader } from '../onboarding/BoatWaveLoader';
import { AiResultDialogView } from '../ui/AiResultDialogView';
import { OpenUIErrorBoundary } from '../ui/OpenUIErrorBoundary';

export interface RoadmapQuizRequest {
  id: string;
  roadmapId: string;
  taskId: string;
  roadmapTitle: string;
  taskTitle: string;
  tag?: string;
  subtasks?: string[];
  loadingLabel?: string;
}

export interface RoadmapQuizDialogProps {
  request: RoadmapQuizRequest | null;
  prepItems?: StoredPrepItem[];
  onSavePrepItem?: (
    item: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>,
  ) => PrepStorageWriteResult;
  onNavigatePrep?: () => void;
  onClose: () => void;
}

function RoadmapQuizRunner({
  request,
  prepItems = [],
  onSavePrepItem,
  onNavigatePrep,
  onClose,
}: Omit<RoadmapQuizDialogProps, 'request'> & { request: RoadmapQuizRequest }) {
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [streamedText, setStreamedText] = useState('');
  const [isStreaming, setIsStreaming] = useState(true);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [renderCrashed, setRenderCrashed] = useState(false);
  const [runCounter, setRunCounter] = useState(0);

  const abortActiveStream = useCallback(() => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  const startQuizStream = useCallback(async () => {
    abortActiveStream();
    const myRequestId = requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStreamedText('');
    setStreamError(null);
    setRenderCrashed(false);
    setIsStreaming(true);
    setRunCounter((c) => c + 1);

    const bodyPayload: Record<string, unknown> = {
      roadmapTitle: request.roadmapTitle,
      taskTitle: request.taskTitle,
    };
    if (request.tag) bodyPayload.tag = request.tag;
    if (request.subtasks && request.subtasks.length > 0) bodyPayload.subtasks = request.subtasks;

    try {
      const res = await fetch(OPENUI_ROUTES.quiz, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;

      if (!res.ok || !res.body) {
        let detail = `Quiz request failed (${res.status})`;
        try {
          const errJson = (await res.json()) as { detail?: string };
          if (errJson?.detail) detail = errJson.detail;
        } catch {
          // ignore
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

      const validation = validateQuizResponse(accumulated);
      if (!validation.isValid) {
        setStreamError(
          validation.fatalErrors[0] || 'Quiz output did not pass strict OpenUI validation.',
        );
      }
    } catch (err) {
      if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;
      setStreamError(err instanceof Error ? err.message : 'Failed to generate quiz.');
    } finally {
      if (requestIdRef.current === myRequestId) {
        setIsStreaming(false);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    }
  }, [abortActiveStream, request]);

  // StrictMode-safe single initial request
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void startQuizStream();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      abortActiveStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.id]);

  useEffect(() => () => abortActiveStream(), [abortActiveStream]);

  const hasStreamedQuestion = useMemo(() => {
    if (!streamedText.trim()) return false;
    try {
      const parsed = bridgeSkillParser.parse(streamedText);
      const root = parsed.root as { props?: { children?: unknown[] } } | null | undefined;
      const children = root?.props?.children;
      if (!Array.isArray(children)) return false;
      return children.some((child) => {
        if (!child || typeof child !== 'object') return false;
        const el = child as {
          typeName?: string;
          props?: { questions?: Array<{ id?: unknown; question?: unknown }> };
        };
        if (el.typeName !== 'RoadmapQuizCard') return false;
        const qs = el.props?.questions;
        return (
          Array.isArray(qs) &&
          qs.some(
            (q) =>
              Boolean(q && typeof q.id === 'string' && q.id.trim().length > 0) &&
              Boolean(typeof q.question === 'string' && q.question.trim().length > 0),
          )
        );
      });
    } catch {
      return false;
    }
  }, [streamedText]);

  const completedValidation = useMemo(() => {
    if (isStreaming) return null;
    return validateQuizResponse(streamedText);
  }, [isStreaming, streamedText]);

  const failed =
    Boolean(streamError) ||
    renderCrashed ||
    (!isStreaming && (!completedValidation || !completedValidation.isValid));

  // Show loader until the first real question starts streaming (never stuck on empty/invalid finished output)
  const showLoader = isStreaming && !hasStreamedQuestion && !failed;

  const quizItemId = `quiz-${request.taskId}`;
  const canSaveQuiz = Boolean(!isStreaming && !failed && completedValidation?.isValid && onSavePrepItem);
  const isSaved = useMemo(
    () =>
      prepItems.some(
        (entry) =>
          entry.kind === 'quiz' &&
          entry.roadmapId === request.roadmapId &&
          entry.targetType === 'task' &&
          entry.targetItemId === request.taskId &&
          entry.payload.itemId === quizItemId,
      ),
    [prepItems, quizItemId, request.roadmapId, request.taskId],
  );

  const handleSaveQuiz = () => {
    setSaveError(null);
    if (!canSaveQuiz || !completedValidation?.isValid || !onSavePrepItem) return;
    const result = onSavePrepItem({
      kind: 'quiz',
      roadmapId: request.roadmapId,
      targetType: 'task',
      targetItemId: request.taskId,
      sourceTitle: `${request.roadmapTitle} · ${request.taskTitle}`,
      payload: {
        itemId: quizItemId,
        title: completedValidation.title ?? `${request.taskTitle} Quiz`,
        difficulty: completedValidation.difficulty,
        questions: completedValidation.questions,
      },
    });
    if (!result.ok) {
      setSaveError(result.error || 'Could not save quiz to Prep.');
    }
  };

  const handleClose = () => {
    abortActiveStream();
    onClose();
  };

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
        title={request.loadingLabel ?? `Generating quiz for ${request.taskTitle}...`}
        onCancel={handleClose}
      />
    );
  }

  const headerActions = onSavePrepItem ? (
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={!canSaveQuiz}
        onClick={handleSaveQuiz}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          isSaved
            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
            : 'border-[#cad6a4]/35 bg-[#a7b785]/12 text-[#e4edd0] hover:border-[#cad6a4] hover:bg-[#a7b785]/22'
        }`}
      >
        {isSaved ? (
          <>
            <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Saved</span>
          </>
        ) : (
          <>
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Quiz</span>
          </>
        )}
      </button>
      {isSaved && onNavigatePrep && (
        <button
          type="button"
          onClick={() => {
            handleClose();
            onNavigatePrep();
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b172c] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#cad6a4]/50 hover:text-white transition cursor-pointer"
        >
          <span>View in Prep</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  ) : undefined;

  return (
    <AiResultDialogView
      open
      title={`${request.taskTitle} Quiz`}
      subtitle={request.roadmapTitle}
      badge={isStreaming ? 'STREAMING QUIZ...' : 'ROADMAP QUIZ'}
      icon={<HelpCircle className="h-4 w-4" aria-hidden="true" />}
      onClose={handleClose}
      headerActions={headerActions}
      autoScrollEnabled={isStreaming}
      autoScrollTrigger={streamedText.length}
    >
      {saveError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-500/35 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200"
        >
          {saveError}
        </div>
      )}
      {failed ? (
        <div className="rounded-2xl border border-amber-400/35 bg-[#12101a]/95 p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-white">Could not generate quiz</h3>
              <p className="mt-1 text-xs text-slate-300">
                {streamError ||
                  completedValidation?.fatalErrors[0] ||
                  'The quiz response did not pass OpenUI validation.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void startQuizStream()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400/20 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <OpenUIErrorBoundary
          resetKey={`${request.id}-${runCounter}`}
          onCrash={() => setRenderCrashed(true)}
        >
          <Renderer
            response={streamedText}
            library={bridgeSkillLibrary}
            isStreaming={isStreaming}
          />
        </OpenUIErrorBoundary>
      )}
    </AiResultDialogView>
  );
}

export function RoadmapQuizDialog(props: RoadmapQuizDialogProps) {
  if (!props.request) return null;
  return <RoadmapQuizRunner key={props.request.id} {...props} request={props.request} />;
}
