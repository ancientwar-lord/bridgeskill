import { useEffect, useRef, useState } from 'react';
import type { RoadmapResponse } from '../lib/api';

export function useTrackExpansion(roadmaps: RoadmapResponse[], isStreaming: boolean) {
  const [expandedRoadmapIds, setExpandedRoadmapIds] = useState<Set<string>>(() => new Set());
  const autoExpandedDuringStreamRef = useRef<Set<string>>(new Set());

  // Auto-expand every newly streamed track so all tracks & tasks stream visibly on UI
  useEffect(() => {
    if (!isStreaming) {
      autoExpandedDuringStreamRef.current.clear();
      return;
    }

    const newlyArrivedIds = roadmaps
      .map((r) => r.id)
      .filter((id) => !autoExpandedDuringStreamRef.current.has(id));

    if (newlyArrivedIds.length > 0) {
      for (const id of newlyArrivedIds) {
        autoExpandedDuringStreamRef.current.add(id);
      }
      setExpandedRoadmapIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyArrivedIds) {
          next.add(id);
        }
        return next;
      });
    }
  }, [isStreaming, roadmaps]);

  const toggleExpand = (roadmapId: string) => {
    setExpandedRoadmapIds((prev) => {
      const next = new Set(prev);
      if (next.has(roadmapId)) {
        next.delete(roadmapId);
      } else {
        next.add(roadmapId);
      }
      return next;
    });
  };

  const hasExpandedTracks = expandedRoadmapIds.size > 0;

  const toggleAllTracks = () => {
    if (hasExpandedTracks) {
      setExpandedRoadmapIds(new Set());
    } else {
      setExpandedRoadmapIds(new Set(roadmaps.map((r) => r.id)));
    }
  };

  return {
    expandedRoadmapIds,
    hasExpandedTracks,
    toggleExpand,
    toggleAllTracks,
  };
}
