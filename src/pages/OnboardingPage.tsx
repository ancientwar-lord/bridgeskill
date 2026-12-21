import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import type { ActionEvent } from '@openuidev/react-lang';
import type { UserContext } from '../lib/api';
import { readNdjsonResponse } from '../lib/ndjsonReader';
import { bridgeSkillParser } from '../lib/openui';
import { OPENUI_ROUTES } from '../lib/openuiRoutes';
import { validateSkillGapResponse } from '../lib/openuiValidators';
import {
  buildSkillGapEnrichedPrompt,
  buildSkillGapUserContext,
  parseSkillGapAssessments,
} from '../lib/onboardingUtils';
import {
  saveStoredSkillGapState,
  type StoredSkillGapState,
} from '../lib/storage';
import { OliveBoatIcon } from '../components/icons/OliveBoatIcon';
import { GoalPromptStep } from '../components/onboarding/GoalPromptStep';
import { SkillGapAssessmentStep } from '../components/onboarding/SkillGapAssessmentStep';

interface OnboardingPageProps {
  initialPrompt?: string;
  existingRoadmapTitle?: string;
  canCancel?: boolean;
  onCancel?: () => void;
  onBackHome: () => void;
  onStartStreamingRoadmap: (payload: {
    prompt: string;
    enrichedPrompt: string;
    userContext?: UserContext;
  }) => void;
}

export function OnboardingPage({
  initialPrompt = '',
  existingRoadmapTitle,
  canCancel = false,
  onCancel,
  onBackHome,
  onStartStreamingRoadmap,
}: OnboardingPageProps) {
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [step, setStep] = useState<'goal' | 'skill-gap'>('goal');
  const [prompt, setPrompt] = useState(initialPrompt);
  const [error, setError] = useState<string | null>(null);
  const [streamedText, setStreamedText] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [skillGapAssessment, setSkillGapAssessment] = useState<StoredSkillGapState | null>(null);

  const abortActiveStream = useCallback(() => {
    requestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  useEffect(() => () => abortActiveStream(), [abortActiveStream]);

  const hasRenderableUi = useMemo(() => {
    if (!streamedText.trim()) return false;
    try {
      const parsed = bridgeSkillParser.parse(streamedText);
      if (!parsed.root) return false;
      return JSON.stringify(parsed.root).includes('SkillGapAssessmentCard');
    } catch {
      return false;
    }
  }, [streamedText]);

  const completedValidation = useMemo(() => {
    if (isRunning || !streamedText.trim()) return null;
    return validateSkillGapResponse(streamedText);
  }, [isRunning, streamedText]);

  const runSkillGapAssessmentStream = useCallback(
    async (cleanedGoal: string) => {
      abortActiveStream();
      const myRequestId = requestIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setStreamedText('');
      setStreamError(null);
      setError(null);
      setIsRunning(true);

      const bodyPayload: Record<string, unknown> = { goal: cleanedGoal };
      if (existingRoadmapTitle) bodyPayload.existingRoadmapTitle = existingRoadmapTitle;

      try {
        const res = await fetch(OPENUI_ROUTES.skillGap, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
          signal: controller.signal,
        });

        if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;

        if (!res.ok || !res.body) {
          let detail = `Skill Gap request failed (${res.status})`;
          try {
            const errJson = (await res.json()) as { detail?: string };
            if (errJson?.detail) detail = errJson.detail;
          } catch {
            // ignore
          }
          setStreamError(detail);
          return;
        }

        const accumulated = await readNdjsonResponse(res, {
          signal: controller.signal,
          shouldStop: () => requestIdRef.current !== myRequestId,
          onText: (nextText) => {
            if (requestIdRef.current === myRequestId && !controller.signal.aborted) {
              setStreamedText(nextText);
            }
          },
        });

        if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;

        if (!accumulated.trim()) {
          setStreamError('Received an empty Skill Gap response. Please retry.');
        }
      } catch (err) {
        if (requestIdRef.current !== myRequestId || controller.signal.aborted) return;
        setStreamError(
          err instanceof Error ? err.message : 'Could not load Skill Gap Assessment.',
        );
      } finally {
        if (requestIdRef.current === myRequestId) {
          setIsRunning(false);
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
        }
      }
    },
    [abortActiveStream, existingRoadmapTitle],
  );

  const handleStartSkillGapAssessment = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = prompt.trim();
    if (cleaned.length < 3) {
      setError('Please describe your target career path or pick a starter prompt above.');
      return;
    }
    setStep('skill-gap');
    await runSkillGapAssessmentStream(cleaned);
  };

  const handleGenerateRoadmap = (overrideSkillGapAssessment?: StoredSkillGapState | null) => {
    const cleaned = prompt.trim();
    if (cleaned.length < 3) {
      setError('Please describe your target career path or pick a starter prompt above.');
      return;
    }

    abortActiveStream();

    const activeSkillGapAssessment =
      overrideSkillGapAssessment !== undefined ? overrideSkillGapAssessment : skillGapAssessment;
    const enrichedPrompt = buildSkillGapEnrichedPrompt(cleaned, activeSkillGapAssessment);
    const userContext = buildSkillGapUserContext(activeSkillGapAssessment);

    onStartStreamingRoadmap({ prompt: cleaned, enrichedPrompt, userContext });
  };

  const handleOpenUIAction = (event: ActionEvent) => {
    if (event.type === 'skill_gap_assessment_update') {
      const params = (event.params ?? {}) as Record<string, unknown>;
      const roleTitle =
        typeof params.roleTitle === 'string' && params.roleTitle.trim()
          ? params.roleTitle.trim()
          : prompt.trim() || 'Target Role';
      const detectedLevel =
        typeof params.detectedLevel === 'string' && params.detectedLevel.trim()
          ? params.detectedLevel.trim()
          : 'Unspecified';
      const assessments = parseSkillGapAssessments(params.assessments);
      if (assessments.length === 0) return;

      const nextState: StoredSkillGapState = {
        goalPrompt: prompt.trim() || roleTitle,
        roleTitle,
        detectedLevel,
        assessments,
        updatedAt: new Date().toISOString(),
      };
      saveStoredSkillGapState(nextState);
      setSkillGapAssessment(nextState);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-y-auto bg-[#040a1a] text-slate-100">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-[#94b6c9]/10 blur-[120px]" />
        <div className="absolute bottom-0 left-1/4 h-[280px] w-[480px] rounded-full bg-[#a7b785]/10 blur-[120px]" />
      </div>

      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-5">
        <button
          type="button"
          onClick={() => {
            abortActiveStream();
            onBackHome();
          }}
          className="inline-flex items-center gap-2.5 rounded-xl px-2 py-1 hover:bg-white/5 transition cursor-pointer"
        >
          <OliveBoatIcon className="w-7 h-7 shrink-0" />
          <span className="font-serif text-xl font-bold tracking-tight bg-linear-to-b from-[#f6f9fe] via-[#cfd9ea] to-[#cad6a4] bg-clip-text text-transparent">
            BridgeSkill
          </span>
        </button>

        {canCancel && onCancel ? (
          <button
            type="button"
            onClick={() => {
              abortActiveStream();
              onCancel();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#a7b785]/30 bg-[#0a1324]/80 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-[#cad6a4]/60 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              abortActiveStream();
              onBackHome();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-slate-400 hover:border-[#cad6a4]/40 hover:text-slate-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>
        )}
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 sm:px-6 py-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-4xl space-y-7"
        >
          {step === 'goal' ? (
            <GoalPromptStep
              canCancel={canCancel}
              generating={false}
              prompt={prompt}
              error={error}
              onPromptChange={(value) => {
                setPrompt(value);
                if (error) setError(null);
              }}
              onSubmit={(e) => void handleStartSkillGapAssessment(e)}
            />
          ) : (
            <SkillGapAssessmentStep
              generating={false}
              isRunning={isRunning}
              error={error}
              streamError={streamError}
              hasRenderableUi={hasRenderableUi}
              latestAssistantText={streamedText}
              validationFailed={Boolean(completedValidation && !completedValidation.isValid)}
              onEditGoal={() => {
                abortActiveStream();
                setStep('goal');
              }}
              onRetryStream={() => void runSkillGapAssessmentStream(prompt.trim())}
              onGenerateDirectly={() => handleGenerateRoadmap(null)}
              onGenerateWithAssessment={() => handleGenerateRoadmap(skillGapAssessment)}
              onOpenUIAction={handleOpenUIAction}
            />
          )}
        </motion.div>
      </main>
    </div>
  );
}
