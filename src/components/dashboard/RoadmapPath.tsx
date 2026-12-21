import { AnimatePresence, motion } from 'framer-motion';
import { ChevronsDown, ChevronsUp, Compass, Plus } from 'lucide-react';
import type { RoadmapResponse } from '../../lib/api';
import type { PrepStorageWriteResult, StoredPrepItem } from '../../lib/prepStorage';
import type { RoadmapAskAiPracticePayload } from '../openui/views/RoadmapAskAiPracticeView';
import { computeRoadmapProgress } from '../../lib/roadmapProgress';
import { useTrackExpansion } from '../../hooks/useTrackExpansion';
import Roadmap from '../roadmap/Roadmap';
import { TrackPathCard, TrackPathConnector } from './TrackPathCard';

export interface RoadmapPathProps {
  roadmaps: RoadmapResponse[];
  activeRoadmapId?: string;
  isStreaming?: boolean;
  prepItems?: StoredPrepItem[];
  onToggleSubtask: (roadmapId: string, subtaskId: string) => void;
  onSavePrepItem?: (
    item: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>,
  ) => PrepStorageWriteResult;
  onAttemptQuiz?: (quiz: RoadmapAskAiPracticePayload, sourceTitle: string) => void;
  onNavigatePrep: () => void;
  onCreateRoadmap: () => void;
}

const DESKTOP_CURVE_OFFSETS = [0, -92, -112, -36, 72, 112, 80, 0];

function getDesktopOffsetX(index: number, total: number): number {
  if (total <= 1) return 0;
  return DESKTOP_CURVE_OFFSETS[index % DESKTOP_CURVE_OFFSETS.length];
}

export function RoadmapPath({
  roadmaps,
  activeRoadmapId,
  isStreaming = false,
  prepItems = [],
  onToggleSubtask,
  onSavePrepItem,
  onAttemptQuiz,
  onNavigatePrep,
  onCreateRoadmap,
}: RoadmapPathProps) {
  const { expandedRoadmapIds, hasExpandedTracks, toggleExpand, toggleAllTracks } =
    useTrackExpansion(roadmaps, isStreaming);

  if (roadmaps.length === 0) {
    return (
      <section
        aria-label="Empty learning path"
        className="mx-auto max-w-xl rounded-3xl border border-[#a7b785]/25 bg-[#081124]/90 px-6 py-12 text-center shadow-2xl"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#cad6a4]/35 bg-[#a7b785]/12 text-[#cad6a4]">
          <Compass className="h-8 w-8" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold tracking-tight text-white">No roadmap tracks yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          Create your first personalized roadmap to start your learning path, track tasks, and
          measure progress across every subtask.
        </p>
        <button
          type="button"
          onClick={onCreateRoadmap}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] px-5 py-2.5 text-sm font-bold text-[#08100a] shadow-lg shadow-[#8d9e6e]/25 transition hover:from-[#d7e3b3] hover:to-[#b8c796] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#cad6a4] cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Your First Roadmap</span>
        </button>
      </section>
    );
  }

  const enriched = roadmaps.map((roadmap) => ({
    roadmap,
    progress: computeRoadmapProgress(roadmap),
  }));

  const currentIndex = (() => {
    const firstInProgress = enriched.findIndex((item) => item.progress.status === 'in-progress');
    if (firstInProgress >= 0) return firstInProgress;
    if (activeRoadmapId) {
      const activeIdx = enriched.findIndex((item) => item.roadmap.id === activeRoadmapId);
      if (activeIdx >= 0) return activeIdx;
    }
    const firstNotStarted = enriched.findIndex((item) => item.progress.status === 'not-started');
    if (firstNotStarted >= 0) return firstNotStarted;
    return enriched.length - 1;
  })();

  return (
    <section aria-label="Roadmap learning path" className="relative mx-auto w-full max-w-4xl pb-12">
      <button
        type="button"
        onClick={toggleAllTracks}
        className="fixed top-[72px] right-6 z-30 inline-flex items-center gap-1.5 rounded-xl border border-[#cad6a4]/40 bg-[#0a1324]/90 px-3.5 py-2 text-xs font-semibold text-[#eef4de] shadow-lg backdrop-blur-md transition hover:border-[#cad6a4] hover:bg-[#13223b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cad6a4] cursor-pointer"
      >
        {hasExpandedTracks ? (
          <>
            <ChevronsUp className="h-3.5 w-3.5 text-[#cad6a4]" aria-hidden="true" />
            <span>Hide All Roadmap Tasks</span>
          </>
        ) : (
          <>
            <ChevronsDown className="h-3.5 w-3.5 text-[#cad6a4]" aria-hidden="true" />
            <span>Show All Roadmap Tasks</span>
          </>
        )}
      </button>

      <ol className="relative list-none p-0 m-0 flex flex-col items-center">
        {enriched.map(({ roadmap, progress }, idx) => {
          const offsetX = getDesktopOffsetX(idx, enriched.length);
          const nextOffsetX =
            idx < enriched.length - 1 ? getDesktopOffsetX(idx + 1, enriched.length) : offsetX;
          const isCurrent = idx === currentIndex;
          const isCompleted = progress.status === 'completed';
          const isExpanded = expandedRoadmapIds.has(roadmap.id);
          const cardOnLeft = offsetX > 30;
          const hasNext = idx < enriched.length - 1;

          return (
            <li key={roadmap.id} className="w-full flex flex-col items-center">
              <TrackPathCard
                roadmap={roadmap}
                progress={progress}
                isCurrent={isCurrent}
                isExpanded={isExpanded}
                offsetX={offsetX}
                cardOnLeft={cardOnLeft}
                onToggleExpand={() => toggleExpand(roadmap.id)}
              />

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    key={`${roadmap.id}-inline-roadmap`}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full overflow-hidden"
                  >
                    <div className="pt-2 pb-2 overflow-x-auto">
                      {roadmap.tasks.length > 0 && (
                        <Roadmap
                          roadmapId={roadmap.id}
                          title={roadmap.title}
                          tasks={roadmap.tasks}
                          hideProgressHeader
                          prepItems={prepItems}
                          onToggleSubtask={(subtaskId) => onToggleSubtask(roadmap.id, subtaskId)}
                          onSavePrepItem={onSavePrepItem}
                          onAttemptQuiz={onAttemptQuiz}
                          onNavigatePrep={onNavigatePrep}
                        />
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {hasNext && !isExpanded && (
                <TrackPathConnector
                  offsetX={offsetX}
                  nextOffsetX={nextOffsetX}
                  isCompleted={isCompleted}
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
