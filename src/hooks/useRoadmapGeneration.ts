import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoadmapResponse, UserContext } from '../lib/api';
import {
  generateWorkspaceId,
  saveStoredWorkspace,
  type StoredWorkspace,
} from '../lib/storage';
import { streamRoadmapsWithOpenUI } from '../lib/streamRoadmapOpenUI';

export interface PendingRoadmapRequest {
  prompt: string;
  enrichedPrompt: string;
  userContext?: UserContext;
}

interface UseRoadmapGenerationOptions {
  workspace: StoredWorkspace | null;
  primaryRoadmapTitle?: string;
  onWorkspaceChange: (next: StoredWorkspace | null) => void;
  onShowOnboardingChange: (show: boolean) => void;
  onNavigateDashboard: () => void;
  onResetAutoScroll: () => void;
}

export function useRoadmapGeneration({
  workspace,
  primaryRoadmapTitle,
  onWorkspaceChange,
  onShowOnboardingChange,
  onNavigateDashboard,
  onResetAutoScroll,
}: UseRoadmapGenerationOptions) {
  const [streamingDraft, setStreamingDraft] = useState<RoadmapResponse[] | null>(null);
  const [isStreamingRoadmap, setIsStreamingRoadmap] = useState(false);
  const [waitingForFirstStream, setWaitingForFirstStream] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<PendingRoadmapRequest | null>(null);
  const [roadmapToast, setRoadmapToast] = useState<'hidden' | 'generating' | 'ready'>('hidden');

  const roadmapRequestIdRef = useRef(0);
  const streamAbortRef = useRef<AbortController | null>(null);
  const previousWorkspaceSnapshotRef = useRef<StoredWorkspace | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const abortActiveRoadmapStream = useCallback(() => {
    roadmapRequestIdRef.current += 1;
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
  }, []);

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortActiveRoadmapStream();
      clearToastTimer();
    };
  }, [abortActiveRoadmapStream, clearToastTimer]);

  const showRoadmapReadyToast = useCallback(() => {
    setRoadmapToast('ready');
    clearToastTimer();
    toastTimerRef.current = window.setTimeout(() => {
      setRoadmapToast('hidden');
    }, 4500);
  }, [clearToastTimer]);

  const cancelStreamingRoadmap = useCallback(() => {
    abortActiveRoadmapStream();
    setIsStreamingRoadmap(false);
    setWaitingForFirstStream(false);
    setStreamingDraft(null);
    setRoadmapToast('hidden');

    const snapshot = previousWorkspaceSnapshotRef.current;
    onWorkspaceChange(snapshot);
    if (!snapshot?.onboarded) {
      onShowOnboardingChange(true);
    }
  }, [abortActiveRoadmapStream, onShowOnboardingChange, onWorkspaceChange]);

  const resetGenerationState = useCallback(() => {
    abortActiveRoadmapStream();
    clearToastTimer();
    setIsStreamingRoadmap(false);
    setWaitingForFirstStream(false);
    setStreamingDraft(null);
    setRoadmapError(null);
    setRoadmapToast('hidden');
  }, [abortActiveRoadmapStream, clearToastTimer]);

  const startStreamingRoadmap = useCallback(
    async (payload: PendingRoadmapRequest) => {
      abortActiveRoadmapStream();
      const myRequestId = roadmapRequestIdRef.current;
      const controller = new AbortController();
      streamAbortRef.current = controller;

      clearToastTimer();
      onResetAutoScroll();

      previousWorkspaceSnapshotRef.current = workspace;
      setLastRequest(payload);
      setRoadmapError(null);
      setStreamingDraft(null);
      setIsStreamingRoadmap(true);
      setWaitingForFirstStream(true);
      setRoadmapToast('generating');

      let revealedDashboard = false;
      let streamCommitted = false;

      try {
        const result = await streamRoadmapsWithOpenUI({
          prompt: payload.enrichedPrompt,
          existingRoadmapTitle: primaryRoadmapTitle,
          userContext: payload.userContext,
          signal: controller.signal,
          onTracksPreview: (previewTracks) => {
            if (roadmapRequestIdRef.current !== myRequestId || controller.signal.aborted) return;
            setStreamingDraft(previewTracks);
            if (!revealedDashboard && previewTracks.some((t) => t.tasks.length > 0)) {
              revealedDashboard = true;
              setWaitingForFirstStream(false);
              onShowOnboardingChange(false);
              onNavigateDashboard();
            }
          },
        });

        if (roadmapRequestIdRef.current !== myRequestId || controller.signal.aborted) return;

        if (!result.validation.isValid || result.validation.tracks.length === 0) {
          const reason =
            result.validation.fatalErrors[0] ||
            'Generated roadmap did not pass strict OpenUI validation.';
          setStreamingDraft(null);
          onWorkspaceChange(previousWorkspaceSnapshotRef.current);
          setRoadmapError(reason);
          setRoadmapToast('hidden');
          return;
        }

        const validatedTracks = result.validation.tracks;
        const nextWorkspace: StoredWorkspace = {
          workspaceId: workspace?.workspaceId || generateWorkspaceId(),
          onboarded: true,
          careerPrompt: payload.prompt,
          roadmap: validatedTracks[0],
          roadmaps: validatedTracks,
          activeRoadmapId: validatedTracks[0].id,
          updatedAt: new Date().toISOString(),
        };
        saveStoredWorkspace(nextWorkspace);
        onWorkspaceChange(nextWorkspace);
        setStreamingDraft(null);
        setRoadmapError(null);
        onShowOnboardingChange(false);
        onNavigateDashboard();
        streamCommitted = true;
      } catch (err) {
        if (roadmapRequestIdRef.current !== myRequestId || controller.signal.aborted) {
          return;
        }
        setStreamingDraft(null);
        onWorkspaceChange(previousWorkspaceSnapshotRef.current);
        setRoadmapError(
          err instanceof Error ? err.message : 'Roadmap generation failed. Please retry.',
        );
        setRoadmapToast('hidden');
      } finally {
        if (roadmapRequestIdRef.current === myRequestId) {
          setIsStreamingRoadmap(false);
          setWaitingForFirstStream(false);
          if (streamAbortRef.current === controller) {
            streamAbortRef.current = null;
          }
          if (streamCommitted && !controller.signal.aborted) {
            showRoadmapReadyToast();
          }
        }
      }
    },
    [
      abortActiveRoadmapStream,
      clearToastTimer,
      onNavigateDashboard,
      onResetAutoScroll,
      onShowOnboardingChange,
      onWorkspaceChange,
      primaryRoadmapTitle,
      showRoadmapReadyToast,
      workspace,
    ],
  );

  return {
    streamingDraft,
    isStreamingRoadmap,
    waitingForFirstStream,
    roadmapError,
    setRoadmapError,
    lastRequest,
    roadmapToast,
    startStreamingRoadmap,
    cancelStreamingRoadmap,
    resetGenerationState,
  };
}
