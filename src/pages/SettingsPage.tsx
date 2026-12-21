import { useCallback, useEffect, useState, type MutableRefObject } from 'react';
import { Briefcase, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  deriveProfileFromOnboarding,
  getUserLearningProfile,
  loadStoredSkillGapState,
  loadStoredWorkspace,
  saveStoredUserProfile,
  type StoredUserProfile,
} from '../lib/storage';

const EXPERIENCE_LEVELS = [
  'Unspecified',
  'Student / Intern',
  'Junior (0-2 yrs)',
  'Mid-Level (2-5 yrs)',
  'Senior (5+ yrs)',
] as const;

interface SettingsPageProps {
  saveHandlerRef?: MutableRefObject<(() => void) | null>;
  onSavedFeedbackChange?: (saved: boolean) => void;
}

export function SettingsPage({
  saveHandlerRef,
  onSavedFeedbackChange,
}: SettingsPageProps) {
  const [profile, setProfile] = useState<StoredUserProfile>(() => getUserLearningProfile());

  const updateField = <K extends keyof StoredUserProfile>(
    key: K,
    value: StoredUserProfile[K],
  ) => {
    onSavedFeedbackChange?.(false);
    setProfile((prev) => ({
      ...prev,
      [key]: value,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSave = useCallback(() => {
    const updated: StoredUserProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    saveStoredUserProfile(updated);
    setProfile(updated);
    onSavedFeedbackChange?.(true);
  }, [onSavedFeedbackChange, profile]);

  const handleSyncFromOnboarding = () => {
    const derived = deriveProfileFromOnboarding(
      loadStoredWorkspace(),
      loadStoredSkillGapState(),
    );
    setProfile(derived);
    onSavedFeedbackChange?.(false);
  };

  useEffect(() => {
    if (!saveHandlerRef) return;
    saveHandlerRef.current = handleSave;
    return () => {
      saveHandlerRef.current = null;
    };
  }, [handleSave, saveHandlerRef]);

  return (
    <div className="space-y-6 pb-10">
      <section className="rounded-3xl border border-[#a7b785]/20 bg-[#081124]/85 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-[#cad6a4]" aria-hidden="true" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#e4edd0]">
              Career &amp; Learning Profile
            </h2>
          </div>
          <button
            type="button"
            onClick={handleSyncFromOnboarding}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#a7b785]/30 bg-[#0b1528] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-[#cad6a4]/65 hover:text-white transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sync from Onboarding</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-slate-300">Target Role</span>
            <input
              type="text"
              value={profile.targetRole}
              onChange={(e) => updateField('targetRole', e.target.value)}
              placeholder="e.g. AI Engineer, Backend Engineer, Frontend Engineer"
              className="w-full rounded-xl border border-white/10 bg-[#050c1b] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#cad6a4]/70 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-slate-300">Experience Level</span>
            <select
              value={profile.experienceLevel}
              onChange={(e) => updateField('experienceLevel', e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#050c1b] px-3.5 py-2.5 text-sm text-white focus:border-[#cad6a4]/70 focus:outline-none"
            >
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-slate-300">Onboarding Career Goal</span>
          <textarea
            rows={3}
            value={profile.careerGoal}
            onChange={(e) => updateField('careerGoal', e.target.value)}
            placeholder="Describe your target role and learning focus..."
            className="w-full resize-none rounded-xl border border-white/10 bg-[#050c1b] px-3.5 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:border-[#cad6a4]/70 focus:outline-none"
          />
        </label>
      </section>

      {/* Skill Gap Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-3xl border border-emerald-400/25 bg-[#081124]/85 p-5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Known Skills ({profile.knownSkills.length})
          </h3>
          {profile.knownSkills.length === 0 ? (
            <p className="text-xs text-slate-500">None marked yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {profile.knownSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-amber-400/25 bg-[#081124]/85 p-5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Basic Skills ({profile.basicSkills.length})
          </h3>
          {profile.basicSkills.length === 0 ? (
            <p className="text-xs text-slate-500">None marked yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {profile.basicSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-xs text-amber-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-indigo-400/25 bg-[#081124]/85 p-5 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            Learning Gaps ({profile.learningGaps.length})
          </h3>
          {profile.learningGaps.length === 0 ? (
            <p className="text-xs text-slate-500">None marked yet.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {profile.learningGaps.map((skill) => (
                <span
                  key={skill}
                  className="rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-1 text-xs text-indigo-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Auto-Saved Completed Roadmap Subtasks */}
      <section className="rounded-3xl border border-[#a7b785]/25 bg-[#081124]/85 p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#cad6a4]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-white">Completed Roadmap Subtasks</h3>
          </div>
          <span className="rounded-full border border-[#cad6a4]/30 bg-[#a7b785]/12 px-2.5 py-0.5 text-[11px] font-mono text-[#cad6a4]">
            {profile.completedRoadmapSubtasks.length} completed
          </span>
        </div>

        {profile.completedRoadmapSubtasks.length === 0 ? (
          <p className="text-xs text-slate-500">
            Check off subtasks in your Dashboard roadmap to track your progress here.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {profile.completedRoadmapSubtasks.map((subtask) => (
              <span
                key={subtask}
                className="rounded-xl border border-[#cad6a4]/30 bg-[#a7b785]/12 px-3 py-1 text-xs font-medium text-[#e4edd0]"
              >
                {subtask}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
