import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bookmark, Briefcase, Check, Flame, MessageSquareText } from 'lucide-react';
import { AiResultDialogView } from '../ui/AiResultDialogView';
import { HackathonResults } from './HackathonResults';
import { InterviewQuestionList } from './InterviewQuestionList';
import { JobResults } from './JobResults';
import { RecommendationRefreshButton } from './RecommendationRefreshButton';
import { SkillDemandView } from './SkillDemandView';
import {
  refreshHackathonsLive,
  refreshInterviewsLive,
  refreshJobsLive,
} from '../../lib/recommendationsApi';
import {
  computeProfileHash,
  loadLocalRecommendationCache,
  saveLocalRecommendationCache,
} from '../../lib/recommendationsCache';
import {
  filterAndSortJobsLocally,
  sortHackathonsBySkillOverlap,
} from '../../lib/recommendationsMatching';
import type {
  CanonicalRecommendationBundle,
  JobSourceId,
  RecommendationKind,
  RecommendationStatusResponse,
} from '../../lib/recommendationsSchemas';
import type { PrepStorageWriteResult, StoredPrepItem } from '../../lib/prepStorage';
import type { StoredUserProfile } from '../../lib/storageSchemas';

interface RecommendationDialogProps {
  open: boolean;
  kind: RecommendationKind;
  workspaceId: string;
  profile: StoredUserProfile;
  status: RecommendationStatusResponse | null;
  onSavePrepItem?: (
    item: Omit<StoredPrepItem, 'schemaVersion' | 'savedAt' | 'saveId'>,
  ) => PrepStorageWriteResult;
  onClose: () => void;
}

const DIALOG_META: Record<
  RecommendationKind,
  { title: string; subtitle: string; badge: string; icon: typeof Flame }
> = {
  hackathons: {
    title: 'Hackathon Opportunities',
    subtitle: 'Active HackList aggregator listings.',
    badge: 'HACKATHONS',
    icon: Flame,
  },
  interviews: {
    title: 'Reddit Interview Questions',
    subtitle: 'Sourced verbatim interview questions from Reddit.',
    badge: 'INTERVIEWS',
    icon: MessageSquareText,
  },
  jobs: {
    title: 'Jobs & Skill Demand',
    subtitle: 'Deterministic skill matching & sampled demand.',
    badge: 'JOBS & DEMAND',
    icon: Briefcase,
  },
};

export function RecommendationDialog({
  open,
  kind,
  workspaceId,
  profile,
  status,
  onSavePrepItem,
  onClose,
}: RecommendationDialogProps) {
  const [activeFilterSkillId, setActiveFilterSkillId] = useState<string | null>(null);
  const [bundle, setBundle] = useState<CanonicalRecommendationBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToPrep, setSavedToPrep] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  // Read Job Source & Location directly from Settings profile
  const jobSource: JobSourceId =
    profile.jobSource === 'litescrape_google' ? 'litescrape_google' : 'crawl4ai_linkedin';
  const rawLocation = profile.preferredLocation?.trim() || 'Remote';
  const location = rawLocation === 'US' ? 'United States' : rawLocation;

  const profileHash = useMemo(() => computeProfileHash(profile), [profile]);
  const targetRole = profile.targetRole.trim() || 'Software Engineer';

  // Pure local cache lookup on open — ZERO network calls!
  useEffect(() => {
    if (!open) return;
    setError(null);
    setActiveFilterSkillId(null);
    setSavedToPrep(false);

    const lookup = loadLocalRecommendationCache({
      workspaceId,
      kind,
      profileHash,
      location: kind === 'jobs' ? location : '',
      jobSource: kind === 'jobs' ? jobSource : null,
    });
    setBundle(lookup.bundle);
  }, [open, workspaceId, kind, profileHash, location, jobSource]);

  // Cancel any in-flight refresh when dialog closes
  useEffect(() => {
    if (!open && abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setLoading(false);
    }
  }, [open]);

  const handleRefresh = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    requestIdRef.current += 1;
    const myId = requestIdRef.current;

    setLoading(true);
    setError(null);
    setSavedToPrep(false);

    const profilePayload = {
      targetRole,
      experienceLevel: profile.experienceLevel || 'Unspecified',
      knownSkills: profile.knownSkills,
      basicSkills: profile.basicSkills,
      learningGaps: profile.learningGaps,
      excludedSkills: profile.excludedSkills,
    };

    try {
      let nextBundle: CanonicalRecommendationBundle;
      if (kind === 'hackathons') {
        nextBundle = await refreshHackathonsLive({ profile: profilePayload }, controller.signal);
      } else if (kind === 'interviews') {
        nextBundle = await refreshInterviewsLive({ profile: profilePayload }, controller.signal);
      } else {
        nextBundle = await refreshJobsLive(
          {
            profile: profilePayload,
            location,
            jobSource,
            demoLimit: 10,
          },
          controller.signal,
        );
      }

      if (requestIdRef.current !== myId || controller.signal.aborted) return;

      setBundle(nextBundle);
      saveLocalRecommendationCache({
        workspaceId,
        kind,
        profileHash,
        location: kind === 'jobs' ? location : '',
        jobSource: kind === 'jobs' ? jobSource : null,
        bundle: nextBundle,
      });
    } catch (err) {
      if (requestIdRef.current !== myId || controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      if (requestIdRef.current === myId) {
        setLoading(false);
      }
    }
  };

  const displayedJobs = useMemo(() => {
    if (!bundle || bundle.jobs.length === 0) return [];
    return filterAndSortJobsLocally(bundle.jobs, {
      selectedKnownSkills: profile.knownSkills,
      selectedBasicSkills: profile.basicSkills,
      excludedSkills: profile.excludedSkills,
      filterSkillId: activeFilterSkillId,
    });
  }, [bundle, profile.knownSkills, profile.basicSkills, profile.excludedSkills, activeFilterSkillId]);

  const displayedQuestions = useMemo(() => bundle?.questions ?? [], [bundle]);

  const displayedHackathons = useMemo(() => {
    if (!bundle) return [];
    return sortHackathonsBySkillOverlap(bundle.hackathons, [
      ...profile.knownSkills,
      ...profile.basicSkills,
      ...profile.learningGaps,
    ]);
  }, [bundle, profile.knownSkills, profile.basicSkills, profile.learningGaps]);

  const hasResults =
    kind === 'hackathons'
      ? displayedHackathons.length > 0
      : kind === 'interviews'
        ? displayedQuestions.length > 0
        : (bundle?.jobs.length ?? 0) > 0;

  const handleSaveToPrep = () => {
    if (!onSavePrepItem || !bundle || !hasResults) return;
    const baseMeta = {
      roadmapId: workspaceId || 'workspace',
      targetType: 'task' as const,
      targetItemId: `${kind}-${bundle.dataVersion}`,
      sourceTitle: `${DIALOG_META[kind].title} · ${targetRole}`,
    };

    let result: PrepStorageWriteResult;
    if (kind === 'hackathons') {
      result = onSavePrepItem({
        ...baseMeta,
        kind: 'hackathons',
        payload: {
          itemId: bundle.dataVersion,
          hackathons: displayedHackathons,
        },
      });
    } else if (kind === 'interviews') {
      result = onSavePrepItem({
        ...baseMeta,
        kind: 'interviews',
        payload: {
          itemId: bundle.dataVersion,
          questions: displayedQuestions,
        },
      });
    } else {
      result = onSavePrepItem({
        ...baseMeta,
        kind: 'jobs',
        payload: {
          itemId: bundle.dataVersion,
          jobs: displayedJobs,
          skillDemand: bundle.skillDemand,
          sampleSize: bundle.sampleSizeDescriptions,
          fetchedAt: bundle.fetchedAt,
        },
      });
    }

    if (result.ok) {
      setSavedToPrep(true);
    } else if (result.error) {
      setError(result.error);
    }
  };

  const meta = DIALOG_META[kind];
  const Icon = meta.icon;

  return (
    <AiResultDialogView
      open={open}
      title={meta.title}
      subtitle={`${meta.subtitle} · Target: ${targetRole}`}
      badge={meta.badge}
      icon={<Icon className="h-4 w-4" aria-hidden="true" />}
      onClose={onClose}
      footer={
        hasResults ? (
          <div className="flex items-center justify-between gap-3">
            <RecommendationRefreshButton
              status={status}
              loading={loading}
              onRefresh={() => void handleRefresh()}
            />

            {onSavePrepItem && (
              <button
                type="button"
                onClick={handleSaveToPrep}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  savedToPrep
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-[#cad6a4]/45 bg-[#a7b785]/15 text-[#eef4de] hover:border-[#cad6a4] hover:bg-[#a7b785]/25'
                }`}
              >
                {savedToPrep ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Saved to Prep</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save to Prep</span>
                  </>
                )}
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-950/40 px-4 py-3 text-xs text-rose-200"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {hasResults ? (
          <>
            {kind === 'hackathons' && <HackathonResults hackathons={displayedHackathons} />}

            {kind === 'interviews' && <InterviewQuestionList questions={displayedQuestions} />}

            {kind === 'jobs' && (
              <div className="space-y-6">
                <section className="space-y-2.5">
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
                    Skill Demand in Fetched Sample
                  </h3>
                  <SkillDemandView
                    items={bundle?.skillDemand ?? []}
                    sampleSize={bundle?.sampleSizeDescriptions ?? 0}
                    fetchedAt={bundle?.fetchedAt ?? null}
                    activeFilterSkillId={activeFilterSkillId}
                    onToggleFilterSkill={(skillId) =>
                      setActiveFilterSkillId((prev) => (prev === skillId ? null : skillId))
                    }
                  />
                </section>

                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#cad6a4]">
                      Matched Job Openings ({displayedJobs.length})
                    </h3>
                    {activeFilterSkillId && (
                      <button
                        type="button"
                        onClick={() => setActiveFilterSkillId(null)}
                        className="text-[11px] text-[#cad6a4] hover:underline cursor-pointer"
                      >
                        Clear skill filter
                      </button>
                    )}
                  </div>
                  <JobResults jobs={displayedJobs} />
                </section>
              </div>
            )}
          </>
        ) : (
          <div className="flex min-h-[240px] items-center justify-center">
            <RecommendationRefreshButton
              status={status}
              loading={loading}
              onRefresh={() => void handleRefresh()}
            />
          </div>
        )}
      </div>
    </AiResultDialogView>
  );
}
