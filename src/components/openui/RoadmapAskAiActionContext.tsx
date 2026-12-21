import { createContext, useContext } from 'react';

export interface RoadmapAskAiActionState {
  actionsEnabled: boolean;
  savedItemIds: ReadonlySet<string>;
  onViewPrep?: () => void;
}

const DEFAULT_STATE: RoadmapAskAiActionState = {
  actionsEnabled: false,
  savedItemIds: new Set<string>(),
};

export const RoadmapAskAiActionContext = createContext<RoadmapAskAiActionState>(DEFAULT_STATE);

export function useRoadmapAskAiActionState(): RoadmapAskAiActionState {
  return useContext(RoadmapAskAiActionContext);
}
