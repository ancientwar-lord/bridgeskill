from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

SkillGapAssessmentLevel = Literal["know", "basic", "missing"]

NonEmptyShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
NonEmptyMediumText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
NonEmptyTitleText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
NonEmptyGoalText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=2000)]
OptionalShortText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None
OptionalMediumText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None
OptionalTitleText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None


class UserSkillItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: NonEmptyMediumText
    category: NonEmptyShortText = "General"
    level: SkillGapAssessmentLevel | None = None


class UserContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    targetRole: OptionalMediumText = None
    focusAreas: list[NonEmptyShortText] = Field(default_factory=list, max_length=10)
    experienceLevel: OptionalShortText = None
    deadline: OptionalShortText = None
    skills: list[UserSkillItem] = Field(default_factory=list, max_length=25)


class RoadmapAskAiRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    targetType: Literal["task", "subtask"] = "task"
    roadmapTitle: NonEmptyTitleText
    taskTitle: NonEmptyTitleText
    subtaskTitle: OptionalTitleText = None
    subtasks: list[NonEmptyMediumText] = Field(default_factory=list, max_length=20)

    @model_validator(mode="after")
    def require_subtask_title_for_subtask(self) -> "RoadmapAskAiRequest":
        if self.targetType == "subtask" and not (self.subtaskTitle and self.subtaskTitle.strip()):
            raise ValueError("subtaskTitle is required when targetType is 'subtask'.")
        return self


class RoadmapQuizRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    roadmapTitle: NonEmptyTitleText
    taskTitle: NonEmptyTitleText
    tag: Annotated[str, StringConstraints(strip_whitespace=True, max_length=60)] | None = None
    subtasks: list[NonEmptyMediumText] = Field(default_factory=list, max_length=20)


class SkillGapAssessmentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    goal: NonEmptyGoalText
    existingRoadmapTitle: OptionalTitleText = None


class RoadmapGenerationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prompt: NonEmptyGoalText
    existingRoadmapTitle: OptionalTitleText = None
    userContext: UserContext | None = None


RecommendationJobSource = Literal["crawl4ai_linkedin", "litescrape_google"]


class RecommendationProfilePayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    targetRole: NonEmptyMediumText
    experienceLevel: OptionalShortText = "Unspecified"
    knownSkills: list[NonEmptyShortText] = Field(default_factory=list, max_length=25)
    basicSkills: list[NonEmptyShortText] = Field(default_factory=list, max_length=25)
    learningGaps: list[NonEmptyShortText] = Field(default_factory=list, max_length=25)
    excludedSkills: list[NonEmptyShortText] = Field(default_factory=list, max_length=25)


class HackathonsRefreshRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: RecommendationProfilePayload
    location: OptionalShortText = ""


class InterviewsRefreshRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: RecommendationProfilePayload


class JobsRefreshRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    profile: RecommendationProfilePayload
    location: NonEmptyShortText
    jobSource: RecommendationJobSource
    demoLimit: int = Field(default=10, ge=1, le=10)
