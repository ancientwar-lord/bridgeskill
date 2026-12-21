import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Briefcase, Flame, MessageSquareText, RotateCcw, X } from 'lucide-react';
import { DashboardHome } from './DashboardHome';
import { PrepPage } from './PrepPage';
import { SettingsPage } from './SettingsPage';
import { OnboardingPage } from './OnboardingPage';
import { BoatWaveLoader } from '../components/onboarding/BoatWaveLoader';
import { RoadmapProgressHeader } from '../components/roadmap/RoadmapProgressHeader';
import { DashboardBackdrop } from '../components/dashboard/DashboardBackdrop';
import { DashboardSidebar, type DashboardTab } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { StatusToast } from '../components/ui/StatusToast';
import { RecommendationDialog } from '../components/recommendations/RecommendationDialog';
import {
  RoadmapQuizAttemptDialog,
  type ActiveQuizAttempt,
} from '../components/ai/RoadmapQuizAttemptDialog';
import type { RoadmapAskAiPracticePayload } from '../components/openui/views/RoadmapAskAiPracticeView';
import { useRoadmapGeneration } from '../hooks/useRoadmapGeneration';
import { useStreamAutoScroll } from '../hooks/useStreamAutoScroll';
import { computeRoadmapProgress } from '../lib/roadmapProgress';
import { computeTaskProgress } from '../lib/taskProgress';
import {
  clearStoredWorkspace,
  getUserLearningProfile,
  getWorkspaceRoadmaps,
  loadStoredWorkspace,
  updateStoredRoadmap,
  type StoredWorkspace,
} from '../lib/storage';
import { fetchRecommendationsStatus } from '../lib/recommendationsApi';
import type {
  RecommendationKind,
  RecommendationStatusResponse,
} from '../lib/recommendationsSchemas';
import {
  createInitialMilestoneState,
  detectMilestoneTransition,
  type MilestoneState,
} from '../lib/recommendationMilestones';
import {
  loadMilestoneState,
  saveMilestoneState,
} from '../lib/recommendationMilestoneStorage';
import {
  loadStoredPrepItems,
  removeStoredPrepItem,
  upsertStoredPrepItem,
  type PrepStorageWriteResult,
  type StoredPrepItem,
} from '../lib/prepStorage';
import type { RoadmapResponse } from '../lib/api';

function resolveActiveTab(pathname: string): DashboardTab {
  if (pathname.startsWith('/dashboard/prep')) return 'prep';
  if (pathname.startsWith('/dashboard/settings')) return 'settings';
  return 'home';
}

export function DashboardLayout({
  currentPath,
  onNavigate,
}: {
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const [workspace, setWorkspace] = useState<StoredWorkspace | null>(() => loadStoredWorkspace());
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !loadStoredWorkspace()?.onboarded,
  );
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [prepLoadState, setPrepLoadState] = useState(() => loadStoredPrepItems());
  const [activeQuizAttempt, setActiveQuizAttempt] = useState<ActiveQuizAttempt | null>(null);
  const [recommendationStatus, setRecommendationStatus] =
    useState<RecommendationStatusResponse | null>(null);
  const [activeRecDialog, setActiveRecDialog] = useState<RecommendationKind | null>(null);
  const [milestoneState, setMilestoneState] = useState<MilestoneState>(() => {
    const ws = loadStoredWorkspace();
    return ws?.workspaceId
      ? loadMilestoneState(ws.workspaceId).state
      : createInitialMilestoneState('');
  });

  const settingsSaveRef = useRef<(() => void) | null>(null);
  const resetAutoScrollRef = useRef<() => void>(() => {});

  // Bootstrap recommendation status ONCE on mount — NEVER inside popup open or milestone toggle!
  useEffect(() => {
    const controller = new AbortController();
    fetchRecommendationsStatus(controller.signal)
      .then((s) => setRecommendationStatus(s))
      .catch(() => setRecommendationStatus(null));
    return () => controller.abort();
  }, []);

  // Keep milestoneState aligned whenever workspaceId changes (e.g. after onboarding/reset)
  useEffect(() => {
    if (!workspace?.workspaceId) return;
    setMilestoneState((prev) =>
      prev.workspaceId === workspace.workspaceId
        ? prev
        : loadMilestoneState(workspace.workspaceId).state,
    );
  }, [workspace?.workspaceId]);

  const committedRoadmaps = getWorkspaceRoadmaps(workspace);
  const primaryRoadmapTitle = workspace?.roadmap?.title ?? committedRoadmaps[0]?.title;

  const navigateDashboard = useCallback(() => onNavigate('/dashboard'), [onNavigate]);
  const triggerResetAutoScroll = useCallback(() => resetAutoScrollRef.current(), []);

  const {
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
  } = useRoadmapGeneration({
    workspace,
    primaryRoadmapTitle,
    onWorkspaceChange: setWorkspace,
    onShowOnboardingChange: setShowOnboarding,
    onNavigateDashboard: navigateDashboard,
    onResetAutoScroll: triggerResetAutoScroll,
  });

  const displayedRoadmaps =
    isStreamingRoadmap && streamingDraft && streamingDraft.length > 0
      ? streamingDraft
      : committedRoadmaps;

  const activeTab = resolveActiveTab(currentPath);
  const streamedItemCount = displayedRoadmaps.reduce((sum, rm) => sum + 1 + rm.tasks.length, 0);

  const {
    containerRef: mainScrollRef,
    onScroll: handleMainScroll,
    onWheel: handleMainWheel,
    resetAutoScroll,
  } = useStreamAutoScroll<HTMLElement>({
    itemCount: streamedItemCount,
    enabled: isStreamingRoadmap && activeTab === 'home',
    bottomThreshold: 32,
  });
  useEffect(() => {
    resetAutoScrollRef.current = resetAutoScroll;
  }, [resetAutoScroll]);

  const dashboardTotals = displayedRoadmaps.reduce(
    (acc, rm) => {
      const p = computeRoadmapProgress(rm);
      acc.completed += p.completedSubtasks;
      acc.total += p.totalSubtasks;
      return acc;
    },
    { completed: 0, total: 0 },
  );
  const dashboardOverallPct =
    dashboardTotals.total === 0
      ? 0
      : Math.round((dashboardTotals.completed / dashboardTotals.total) * 100);

  const handleSavePrepItem = useCallback(
    (item: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>): PrepStorageWriteResult => {
      const result = upsertStoredPrepItem(item);
      if (result.ok) {
        setPrepLoadState({ items: result.items, error: null });
      }
      return result;
    },
    [],
  );

  const handleRemovePrepItem = useCallback((saveId: string) => {
    const result = removeStoredPrepItem(saveId);
    setPrepLoadState({ items: result.items, error: result.error });
  }, []);

  const handleAttemptQuiz = useCallback(
    (quiz: RoadmapAskAiPracticePayload, sourceTitle: string) => {
      setActiveQuizAttempt({ quiz, sourceTitle });
    },
    [],
  );

  const handleRoadmapChange = (updated: RoadmapResponse) => {
    updateStoredRoadmap(updated);
    setWorkspace((prev) => {
      if (!prev) return prev;
      const prevList = getWorkspaceRoadmaps(prev);
      const hasMatch = prevList.some((r) => r.id === updated.id);
      const nextList = hasMatch
        ? prevList.map((r) => (r.id === updated.id ? updated : r))
        : [...prevList, updated];
      return {
        ...prev,
        roadmap: prev.roadmap?.id === updated.id || !prev.roadmap ? updated : prev.roadmap,
        roadmaps: nextList,
        activeRoadmapId: updated.id,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleToggleSubtaskForRoadmap = (roadmapId: string, subtaskId: string) => {
    if (isStreamingRoadmap) return;
    const target = committedRoadmaps.find((r) => r.id === roadmapId);
    if (!target) return;

    const updated: RoadmapResponse = {
      ...target,
      tasks: target.tasks.map((task) => {
        const updatedSubtasks = task.subtasks.map((s) =>
          s.id === subtaskId ? { ...s, completed: !s.completed } : s,
        );
        const { percentage: pct, status } = computeTaskProgress(updatedSubtasks);
        return {
          ...task,
          subtasks: updatedSubtasks,
          progressPercentage: pct,
          status,
        };
      }),
    };

    const nextCommittedRoadmaps = committedRoadmaps.map((r) =>
      r.id === updated.id ? updated : r,
    );

    handleRoadmapChange(updated);

    // Pure milestone detection on genuine user toggle (ZERO network calls)
    if (!workspace?.workspaceId) return;
    const currentMs =
      milestoneState.workspaceId === workspace.workspaceId
        ? milestoneState
        : loadMilestoneState(workspace.workspaceId).state;

    const detection = detectMilestoneTransition({
      previousRoadmaps: committedRoadmaps,
      nextRoadmaps: nextCommittedRoadmaps,
      milestoneState: currentMs,
    });

    if (detection.detectedChanged) {
      let persistedState = detection.nextDetectedState;
      const canAutoOpen =
        !showOnboarding &&
        !isStreamingRoadmap &&
        activeTab === 'home' &&
        !activeQuizAttempt &&
        !activeRecDialog &&
        detection.trigger !== 'none';

      if (canAutoOpen && detection.trigger !== 'none') {
        if (detection.trigger === 'hackathons' && !persistedState.autoShownHackathons) {
          persistedState = { ...persistedState, autoShownHackathons: true };
          setActiveRecDialog('hackathons');
        } else if (detection.trigger === 'jobs' && !persistedState.autoShownJobs) {
          persistedState = { ...persistedState, autoShownJobs: true };
          setActiveRecDialog('jobs');
        } else if (
          detection.trigger === 'interviews' &&
          persistedState.detectedInterviewSubtaskCount >
            persistedState.autoShownInterviewSubtaskCount
        ) {
          persistedState = {
            ...persistedState,
            autoShownInterviewSubtaskCount: persistedState.detectedInterviewSubtaskCount,
          };
          setActiveRecDialog('interviews');
        }
      }

      setMilestoneState(persistedState);
      saveMilestoneState(persistedState);
    }
  };

  const handleResetWorkspace = () => {
    resetGenerationState();
    clearStoredWorkspace();
    setActiveRecDialog(null);
    setMilestoneState(createInitialMilestoneState(''));
    setWorkspace(null);
    setShowOnboarding(true);
    if (currentPath !== '/dashboard') {
      onNavigate('/dashboard');
    }
  };

  const learningProfile = useMemo(
    () => getUserLearningProfile(),
    // Re-read when workspace or settings change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workspace, settingsSaved, activeRecDialog],
  );

  if (waitingForFirstStream) {
    return (
      <BoatWaveLoader
        title="Charting your personalized roadmap..."
        onCancel={cancelStreamingRoadmap}
      />
    );
  }

  if ((showOnboarding || !workspace) && !isStreamingRoadmap) {
    return (
      <>
        {roadmapError && (
          <div className="fixed top-4 left-1/2 z-[80] w-[min(92vw,560px)] -translate-x-1/2 rounded-2xl border border-amber-400/40 bg-[#12101a]/95 p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-white">Roadmap generation failed</p>
                  <p className="mt-0.5 text-xs text-slate-300">{roadmapError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoadmapError(null)}
                aria-label="Dismiss error"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {lastRequest && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => void startStreamingRoadmap(lastRequest)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}
          </div>
        )}
        <OnboardingPage
          initialPrompt={workspace?.careerPrompt ?? lastRequest?.prompt ?? ''}
          existingRoadmapTitle={primaryRoadmapTitle}
          canCancel={Boolean(workspace?.onboarded)}
          onCancel={() => setShowOnboarding(false)}
          onBackHome={() => onNavigate('/')}
          onStartStreamingRoadmap={(payload) => void startStreamingRoadmap(payload)}
        />
      </>
    );
  }

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[#040a1a] text-slate-100">
      <DashboardSidebar
        activeTab={activeTab}
        onNavigate={onNavigate}
        onResetWorkspace={handleResetWorkspace}
      />

      <div className="relative flex-1 flex flex-col min-w-0 h-dvh overflow-hidden">
        <DashboardTopbar
          activeTab={activeTab}
          settingsSaved={settingsSaved}
          onSaveSettings={() => settingsSaveRef.current?.()}
          onEditWithAi={() => setShowOnboarding(true)}
        />

        <main
          ref={mainScrollRef}
          onScroll={handleMainScroll}
          onWheel={handleMainWheel}
          className={`relative flex-1 overflow-y-auto px-4 sm:px-8 py-6 ${
            activeTab === 'home' ? 'bg-[#04060b] pb-36' : ''
          }`}
        >
          {activeTab === 'home' && <DashboardBackdrop />}

          <div className="relative z-10 max-w-6xl mx-auto">
            {roadmapError && (
              <div
                role="alert"
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-[#12101a]/95 px-4 py-3 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-white">Roadmap update failed: </span>
                    <span className="text-slate-300">{roadmapError}</span>
                    <span className="ml-1 text-slate-400">(Previous roadmap restored.)</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {lastRequest && (
                    <button
                      type="button"
                      onClick={() => void startStreamingRoadmap(lastRequest)}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-400/25 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setRoadmapError(null)}
                    aria-label="Dismiss error"
                    className="rounded-lg p-1 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'home' && (
              <DashboardHome
                roadmaps={displayedRoadmaps}
                activeRoadmapId={workspace?.activeRoadmapId ?? workspace?.roadmap?.id}
                isStreaming={isStreamingRoadmap}
                prepItems={prepLoadState.items}
                onToggleSubtask={handleToggleSubtaskForRoadmap}
                onSavePrepItem={handleSavePrepItem}
                onAttemptQuiz={handleAttemptQuiz}
                onNavigatePrep={() => onNavigate('/dashboard/prep')}
                onCreateRoadmap={() => setShowOnboarding(true)}
              />
            )}

            {activeTab === 'prep' && (
              <PrepPage
                items={prepLoadState.items}
                storageError={prepLoadState.error}
                onAttemptQuiz={handleAttemptQuiz}
                onRemoveItem={handleRemovePrepItem}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPage
                saveHandlerRef={settingsSaveRef}
                onSavedFeedbackChange={setSettingsSaved}
              />
            )}
          </div>
        </main>

        {activeTab === 'home' && displayedRoadmaps.length > 0 && (
          <>
            <div className="pointer-events-auto absolute bottom-[68px] right-4 sm:right-6 z-30 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveRecDialog('interviews')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#cad6a4]/40 bg-[#081124]/92 px-3 py-1.5 text-[11px] font-semibold text-[#e4edd0] shadow-lg backdrop-blur-md transition hover:border-[#cad6a4] hover:bg-[#0e1b36] cursor-pointer"
              >
                <MessageSquareText className="h-3.5 w-3.5 text-[#cad6a4]" aria-hidden="true" />
                <span>Interviews</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRecDialog('hackathons')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#cad6a4]/40 bg-[#081124]/92 px-3 py-1.5 text-[11px] font-semibold text-[#e4edd0] shadow-lg backdrop-blur-md transition hover:border-[#cad6a4] hover:bg-[#0e1b36] cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Hackathons</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRecDialog('jobs')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#cad6a4]/40 bg-[#081124]/92 px-3 py-1.5 text-[11px] font-semibold text-[#e4edd0] shadow-lg backdrop-blur-md transition hover:border-[#cad6a4] hover:bg-[#0e1b36] cursor-pointer"
              >
                <Briefcase className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>Jobs &amp; Demand</span>
              </button>
            </div>
            <RoadmapProgressHeader
              completeSub={dashboardTotals.completed}
              totalSub={dashboardTotals.total}
              overallProgress={dashboardOverallPct}
              dockedBottom
            />
          </>
        )}

        <StatusToast
          open={roadmapToast !== 'hidden'}
          variant={roadmapToast === 'ready' ? 'success' : 'loading'}
          message={roadmapToast === 'ready' ? 'Your roadmap is ready' : 'Generating roadmap...'}
          positionClassName={
            activeTab === 'home' && displayedRoadmaps.length > 0
              ? 'bottom-24 right-5'
              : 'bottom-6 right-5'
          }
        />

        <RoadmapQuizAttemptDialog
          attempt={activeQuizAttempt}
          onClose={() => setActiveQuizAttempt(null)}
        />

        {activeRecDialog && workspace?.workspaceId && (
          <RecommendationDialog
            open
            kind={activeRecDialog}
            workspaceId={workspace.workspaceId}
            profile={learningProfile}
            status={recommendationStatus}
            onSavePrepItem={handleSavePrepItem}
            onClose={() => setActiveRecDialog(null)}
          />
        )}
      </div>
    </div>
  );
}
