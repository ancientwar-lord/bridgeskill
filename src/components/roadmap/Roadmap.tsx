import { useState } from 'react';
import type { RoadmapTaskData } from '../../lib/api';
import type { RoadmapAskAiPracticePayload } from '../openui/views/RoadmapAskAiPracticeView';
import type { PrepStorageWriteResult, StoredPrepItem } from '../../lib/prepStorage';
import {
  RoadmapAskAiDialog,
  type RoadmapAskAiRequest,
} from '../ai/RoadmapAskAiDialog';
import { RoadmapQuizDialog, type RoadmapQuizRequest } from '../ai/RoadmapQuizDialog';
import { RoadmapTaskView } from './RoadmapTaskView';
import { RoadmapProgressHeader } from './RoadmapProgressHeader';
import type { RoadmapAskAiHandler } from './SubtaskList';

export interface RoadmapProps {
  roadmapId: string;
  title: string;
  tasks: RoadmapTaskData[];
  hideProgressHeader?: boolean;
  prepItems?: StoredPrepItem[];
  onToggleSubtask?: (subtaskId: string) => void;
  onSavePrepItem?: (
    item: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>,
  ) => PrepStorageWriteResult;
  onAttemptQuiz?: (quiz: RoadmapAskAiPracticePayload, sourceTitle: string) => void;
  onNavigatePrep?: () => void;
}

export default function Roadmap({
  roadmapId,
  title,
  tasks = [],
  hideProgressHeader = false,
  prepItems = [],
  onToggleSubtask,
  onSavePrepItem,
  onAttemptQuiz,
  onNavigatePrep,
}: RoadmapProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [askAiRequest, setAskAiRequest] = useState<RoadmapAskAiRequest | null>(null);
  const [quizRequest, setQuizRequest] = useState<RoadmapQuizRequest | null>(null);

  const handleRoadmapAskAi: RoadmapAskAiHandler = (target) => {
    const id = `${roadmapId}-${target.type}-${target.type === 'task' ? target.task.id : target.subtask.id}-${Date.now()}`;

    if (target.type === 'task') {
      setAskAiRequest({
        id,
        roadmapId,
        type: 'task',
        itemId: target.task.id,
        roadmapTitle: title,
        taskTitle: target.task.title,
        subtasks: target.task.subtasks.map((s) => s.title),
      });
      return;
    }

    setAskAiRequest({
      id,
      roadmapId,
      type: 'subtask',
      itemId: target.subtask.id,
      roadmapTitle: title,
      taskTitle: target.task.title,
      subtaskTitle: target.subtask.title,
    });
  };

  const handleRoadmapQuiz = (task: RoadmapTaskData) => {
    setQuizRequest({
      id: `quiz-${roadmapId}-${task.id}-${Date.now()}`,
      roadmapId,
      taskId: task.id,
      roadmapTitle: title,
      taskTitle: task.title,
      tag: task.tag,
      subtasks: task.subtasks.map((s) => s.title),
      loadingLabel: `Generating quiz for ${task.title}...`,
    });
  };

  const allSubtasks = tasks.flatMap((t) => t.subtasks || []);
  const totalSub = allSubtasks.length;
  const completeSub = allSubtasks.filter((s) => s.completed).length;
  const overallProgress = totalSub === 0 ? 0 : Math.round((completeSub / totalSub) * 100);

  return (
    <div className="w-full font-sans text-slate-100">
      <div className="relative mx-auto max-w-4xl">
        {!hideProgressHeader && (
          <RoadmapProgressHeader
            completeSub={completeSub}
            totalSub={totalSub}
            overallProgress={overallProgress}
          />
        )}

        <div className={`relative ${hideProgressHeader ? 'pt-4 pb-6' : 'pt-10 pb-20'}`}>
          <div className="absolute left-1/2 top-0 bottom-0 -translate-x-1/2 pointer-events-none">
            <div className="h-full w-px border-l-2 border-dashed border-[#a7b785]/25" />
          </div>

          {tasks.map((task, index) => (
            <RoadmapTaskView
              key={task.id}
              index={index}
              task={task}
              isExpanded={expandedId === task.id}
              onToggle={() => setExpandedId(expandedId === task.id ? null : task.id)}
              onToggleSubtask={onToggleSubtask}
              onRoadmapAskAi={handleRoadmapAskAi}
              onRoadmapQuiz={handleRoadmapQuiz}
            />
          ))}
        </div>
      </div>

      <RoadmapAskAiDialog
        request={askAiRequest}
        prepItems={prepItems}
        onSavePrepItem={onSavePrepItem}
        onAttemptQuiz={onAttemptQuiz}
        onNavigatePrep={onNavigatePrep}
        onClose={() => setAskAiRequest(null)}
      />

      <RoadmapQuizDialog
        request={quizRequest}
        prepItems={prepItems}
        onSavePrepItem={onSavePrepItem}
        onNavigatePrep={onNavigatePrep}
        onClose={() => setQuizRequest(null)}
      />
    </div>
  );
}
