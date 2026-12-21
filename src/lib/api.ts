export interface RoadmapSubtaskData {
  id: string;
  title: string;
  completed: boolean;
}

export interface RoadmapTaskResources {
  youtubeLinks?: string[];
  articles?: string[];
  selfstudyReferences?: string[];
  practiceLinks?: string[];
}

export interface RoadmapTaskData {
  id: string;
  title: string;
  tag?: string;
  category: string;
  description?: string;
  resources?: RoadmapTaskResources | null;
  subtasks: RoadmapSubtaskData[];
  progressPercentage: number;
  status: 'completed' | 'in-progress' | 'pending';
}

export interface RoadmapResponse {
  id: string;
  title: string;
  description: string;
  focus?: string;
  tasks: RoadmapTaskData[];
}

export interface UserSkillItem {
  name: string;
  category?: string;
  level?: 'know' | 'basic' | 'missing' | null;
}

export interface UserContext {
  targetRole?: string;
  focusAreas?: string[];
  experienceLevel?: string;
  deadline?: string;
  skills?: UserSkillItem[];
}
