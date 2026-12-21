import { HelpCircle } from 'lucide-react';
import type { RoadmapAskAiPracticePayload } from '../openui/views/RoadmapAskAiPracticeView';
import { RoadmapQuizView } from '../openui/views/RoadmapQuizView';
import { AiResultDialogView } from '../ui/AiResultDialogView';

export interface ActiveQuizAttempt {
  quiz: RoadmapAskAiPracticePayload;
  sourceTitle: string;
}

interface RoadmapQuizAttemptDialogProps {
  attempt: ActiveQuizAttempt | null;
  onClose: () => void;
}

/**
 * Local Attempt dialog rendering RoadmapQuizView from validated practice or saved Prep data.
 * Makes ZERO AI API requests.
 */
export function RoadmapQuizAttemptDialog({ attempt, onClose }: RoadmapQuizAttemptDialogProps) {
  if (!attempt) return null;

  return (
    <AiResultDialogView
      open
      title={attempt.quiz.title}
      subtitle={attempt.sourceTitle}
      badge="PRACTICE ATTEMPT"
      icon={<HelpCircle className="h-4 w-4" aria-hidden="true" />}
      onClose={onClose}
    >
      <RoadmapQuizView
        key={attempt.quiz.itemId}
        title={attempt.quiz.title}
        difficulty={attempt.quiz.difficulty}
        questions={attempt.quiz.questions}
      />
    </AiResultDialogView>
  );
}
