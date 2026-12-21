import type { RoadmapResponse } from '../lib/api';
import type { PrepStorageWriteResult, StoredPrepItem } from '../lib/prepStorage';
import type { RoadmapAskAiPracticePayload } from '../components/openui/views/RoadmapAskAiPracticeView';
import { RoadmapPath } from '../components/dashboard/RoadmapPath';

export interface DashboardHomeProps {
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

export function DashboardHome({
  roadmaps,
  activeRoadmapId,
  isStreaming = false,
  prepItems = [],
  onToggleSubtask,
  onSavePrepItem,
  onAttemptQuiz,
  onNavigatePrep,
  onCreateRoadmap,
}: DashboardHomeProps) {
  return (
    <div className="pt-2 pb-10">
      <RoadmapPath
        roadmaps={roadmaps}
        activeRoadmapId={activeRoadmapId}
        isStreaming={isStreaming}
        prepItems={prepItems}
        onToggleSubtask={onToggleSubtask}
        onSavePrepItem={onSavePrepItem}
        onAttemptQuiz={onAttemptQuiz}
        onNavigatePrep={onNavigatePrep}
        onCreateRoadmap={onCreateRoadmap}
      />
    </div>
  );
}
