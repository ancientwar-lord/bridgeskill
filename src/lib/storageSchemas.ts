import { z } from 'zod/v4';
import type { RoadmapResponse } from './api';
import {
  NonEmptyStringSchema,
  SkillGapAssessmentLevelSchema,
  type SkillGapAssessmentLevel,
} from '../components/openui/schemas';

export const WORKSPACE_STORAGE_KEY = 'bridgeskill_user_workspace';
export const SKILL_GAP_STORAGE_KEY = 'bridgeskill_skill_gap';
export const USER_PROFILE_STORAGE_KEY = 'bridgeskill_user_profile';

export const WORKSPACE_SCHEMA_VERSION = 'v2-workspace';
export const SKILL_GAP_SCHEMA_VERSION = 'v2-skill-gap';
export const USER_PROFILE_SCHEMA_VERSION = 'v2-user-profile';

const StoredSubtaskSchema = z.object({
  id: NonEmptyStringSchema,
  title: NonEmptyStringSchema,
  completed: z.boolean(),
});

const StoredTaskResourcesSchema = z.object({
  youtubeLinks: z.array(z.string()).optional(),
  articles: z.array(z.string()).optional(),
  selfstudyReferences: z.array(z.string()).optional(),
  practiceLinks: z.array(z.string()).optional(),
});

const StoredTaskSchema = z.object({
  id: NonEmptyStringSchema,
  title: NonEmptyStringSchema,
  tag: z.string().optional(),
  category: NonEmptyStringSchema,
  description: z.string().optional(),
  resources: StoredTaskResourcesSchema.nullable().optional(),
  subtasks: z.array(StoredSubtaskSchema),
  progressPercentage: z.number().min(0).max(100),
  status: z.enum(['completed', 'in-progress', 'pending']),
});

const StoredRoadmapSchema = z.object({
  id: NonEmptyStringSchema,
  title: z.string(),
  description: z.string(),
  focus: z.string().optional(),
  tasks: z.array(StoredTaskSchema),
});

export const StoredWorkspaceSchema = z.object({
  schemaVersion: z.literal(WORKSPACE_SCHEMA_VERSION),
  onboarded: z.literal(true),
  careerPrompt: z.string(),
  roadmap: StoredRoadmapSchema.nullable(),
  roadmaps: z.array(StoredRoadmapSchema).optional(),
  activeRoadmapId: z.string().optional(),
  updatedAt: NonEmptyStringSchema,
});

export interface StoredWorkspace {
  schemaVersion?: typeof WORKSPACE_SCHEMA_VERSION;
  onboarded: boolean;
  careerPrompt: string;
  roadmap: RoadmapResponse | null;
  roadmaps?: RoadmapResponse[];
  activeRoadmapId?: string;
  updatedAt: string;
}

export const StoredSkillGapAssessmentSchema = z.object({
  id: NonEmptyStringSchema,
  name: NonEmptyStringSchema,
  category: NonEmptyStringSchema,
  level: SkillGapAssessmentLevelSchema.nullable(),
});

export const StoredSkillGapStateSchema = z.object({
  schemaVersion: z.literal(SKILL_GAP_SCHEMA_VERSION),
  goalPrompt: z.string(),
  roleTitle: NonEmptyStringSchema,
  detectedLevel: NonEmptyStringSchema,
  assessments: z.array(StoredSkillGapAssessmentSchema),
  updatedAt: NonEmptyStringSchema,
});

export interface StoredSkillGapAssessment {
  id: string;
  name: string;
  category: string;
  level: SkillGapAssessmentLevel | null;
}

export interface StoredSkillGapState {
  schemaVersion?: typeof SKILL_GAP_SCHEMA_VERSION;
  goalPrompt: string;
  roleTitle: string;
  detectedLevel: string;
  assessments: StoredSkillGapAssessment[];
  updatedAt: string;
}

export const StoredUserProfileSchema = z.object({
  schemaVersion: z.literal(USER_PROFILE_SCHEMA_VERSION),
  targetRole: z.string(),
  careerGoal: z.string(),
  experienceLevel: NonEmptyStringSchema,
  knownSkills: z.array(z.string()),
  basicSkills: z.array(z.string()),
  learningGaps: z.array(z.string()),
  excludedSkills: z.array(z.string()),
  activeTracks: z.array(z.string()),
  completedRoadmapSubtasks: z.array(z.string()),
  updatedAt: NonEmptyStringSchema,
});

export interface StoredUserProfile {
  schemaVersion?: typeof USER_PROFILE_SCHEMA_VERSION;
  targetRole: string;
  careerGoal: string;
  experienceLevel: string;
  knownSkills: string[];
  basicSkills: string[];
  learningGaps: string[];
  excludedSkills: string[];
  activeTracks: string[];
  completedRoadmapSubtasks: string[];
  updatedAt: string;
}
