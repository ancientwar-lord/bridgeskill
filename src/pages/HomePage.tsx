import React, { useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Topbar } from '../components/Topbar';
import { OceanCanvas } from '../components/landing/OceanCanvas';
import FeatureOrb from '../components/landing/FeatureOrb';
import { HorizonBoatTrack } from '../components/landing/HorizonBoatTrack';
import { CurrentFlowArrow } from '../components/landing/CurrentFlowArrow';
import { useHorizontalWheelScroll } from '../hooks/useHorizontalWheelScroll';

const PANEL_LABELS = ['Departure', 'Navigation Engine'];

const ENGINE_HIGHLIGHTS = [
  {
    step: 'LEARN',
    desc: 'Follow adaptive, target-locked roadmaps built around your current skills and career goal.',
    color: '#f87171',
  },
  {
    step: 'EXPLORE',
    desc: 'Explore the concepts and traps asked in interviews right now with real-time market intelligence.',
    color: '#818cf8',
  },
  {
    step: 'APPLY',
    desc: 'Apply to live jobs & hackathons tailored to your skills before windows close.',
    color: '#10b981',
  },
];

export function HomePage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { scrollerRef, scrollProgress, activePanel, scrollToPanel } =
    useHorizontalWheelScroll(PANEL_LABELS.length);

  // Shared clockwise rotation state syncing FeatureOrb with the 3 right-side cards
  const [orbRotationStep, setOrbRotationStep] = useState(0);
  const [orbPaused, setOrbPaused] = useState(false);

  const activeStage =
    ((orbRotationStep % ENGINE_HIGHLIGHTS.length) + ENGINE_HIGHLIGHTS.length) %
    ENGINE_HIGHLIGHTS.length;

  const handleStepForward = useCallback(() => {
    setOrbRotationStep((prev) => prev + 1);
  }, []);

  const handleSelectStage = useCallback((targetIndex: number) => {
    setOrbRotationStep((prev) => {
      const current =
        ((prev % ENGINE_HIGHLIGHTS.length) + ENGINE_HIGHLIGHTS.length) %
        ENGINE_HIGHLIGHTS.length;
      const forwardDelta =
        (targetIndex - current + ENGINE_HIGHLIGHTS.length) % ENGINE_HIGHLIGHTS.length;
      return forwardDelta === 0 ? prev : prev + forwardDelta;
    });
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-page text-slate-100">
      <OceanCanvas scrollProgress={scrollProgress} />
      <Topbar onNavigate={onNavigate} />

      <main
        ref={scrollerRef}
        aria-label="BridgeSkill horizontal journey"
        className="horizontal-scroller relative z-10 flex h-dvh w-screen overflow-x-auto overflow-y-hidden"
      >
        {/* PANEL 1 — HERO (Departure) */}
        <section
          id="panel-0"
          className="w-screen h-dvh shrink-0 flex items-center justify-center px-4 sm:px-6 lg:px-8 pt-20 pb-24"
        >
          <div className="flex flex-col items-center text-center space-y-6 max-w-4xl mx-auto">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.12] max-w-4xl mx-auto"
            >
              Sail smoothly through the{' '}
              <span className="bg-linear-to-r from-[#b8d2e0] via-[#94b6c9] to-indigo-300 bg-clip-text text-transparent">
                stormy shifts
              </span>{' '}
              of software development
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="text-sm sm:text-base text-slate-200 font-medium max-w-3xl mx-auto leading-relaxed"
            >
              Built with OpenUI for frictionless generative UI &amp; UX, Nebius for AI intelligence,
              and Monid for live web intelligence tools.
            </motion.p>

            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="text-sm sm:text-base text-slate-300/90 max-w-2xl mx-auto leading-relaxed"
            >
              AI is reshaping tech stacks, interview patterns, and job requirements overnight.
              BridgeSkill replaces stale roadmaps with live, interactive pathways—unlocking
              real-time interview prep, internships, matched jobs, and hackathons tailored to your
              skill level as you progress.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.45 }}
              className="flex items-center justify-center gap-3 pt-2 flex-wrap"
            >
              <a
                href="/dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/dashboard');
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-linear-to-r from-[#cad6a4] to-[#a7b785] hover:from-[#d7e3b3] hover:to-[#b8c796] text-[#08100a] font-bold text-sm transition shadow-lg shadow-[#8d9e6e]/30 no-underline cursor-pointer"
              >
                <span>Explore the Platform</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => scrollToPanel(1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#101812]/75 hover:bg-[#a7b785]/15 border border-[#a7b785]/45 hover:border-[#cad6a4]/75 text-[#d7e3b3] font-semibold text-sm transition backdrop-blur-md cursor-pointer"
              >
                <span>See How It Works</span>
              </button>
            </motion.div>
          </div>
        </section>

        {/* PANEL 2 — NAVIGATION ENGINE + 3-STEP FLOW */}
        <section
          id="panel-1"
          className="relative w-screen h-dvh shrink-0 flex items-center justify-center px-4 sm:px-8 lg:pl-16 lg:pr-12 pt-20 pb-20"
        >
          {/* Left-edge Boundary Spine */}
          <div
            aria-hidden="true"
            className="hidden lg:flex absolute left-4 xl:left-6 top-24 bottom-24 flex-col items-center justify-center gap-4 select-none pointer-events-none z-20"
          >
            <div className="w-px flex-1 bg-linear-to-b from-transparent via-[#a7b785]/45 to-[#cad6a4]/70" />
            <h2
              className="text-sm xl:text-base font-mono font-extrabold uppercase tracking-[0.38em] bg-linear-to-t from-[#9eb07e] via-[#cad6a4] to-[#e4edd0] bg-clip-text text-transparent whitespace-nowrap leading-none"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              NAVIGATION ENGINE
            </h2>
            <div className="w-px flex-1 bg-linear-to-t from-transparent via-[#a7b785]/45 to-[#cad6a4]/70" />
          </div>

          <div className="w-full max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 lg:gap-8">
              <div className="flex flex-col justify-center items-center lg:items-end">
                <FeatureOrb
                  isActivePanel={activePanel === 1}
                  rotationStep={orbRotationStep}
                  onStepForward={handleStepForward}
                  onSelectStep={handleSelectStage}
                  isPaused={orbPaused}
                  onHoverChange={setOrbPaused}
                />
              </div>

              <div
                aria-hidden="true"
                className="hidden lg:flex flex-col items-center justify-center self-stretch py-10 px-1 select-none"
              >
                <div className="w-px flex-1 bg-linear-to-b from-transparent via-[#a7b785]/35 to-transparent" />
              </div>

              <div className="lg:hidden text-center">
                <h2 className="text-lg font-mono font-extrabold uppercase tracking-[0.28em] bg-linear-to-r from-[#9eb07e] via-[#cad6a4] to-[#e4edd0] bg-clip-text text-transparent">
                  NAVIGATION ENGINE
                </h2>
              </div>

              <div
                className="flex flex-col justify-center lg:pl-6"
                onMouseEnter={() => setOrbPaused(true)}
                onMouseLeave={() => setOrbPaused(false)}
              >
                <div className="flex flex-col w-full max-w-[460px] mx-auto lg:mx-0">
                  {ENGINE_HIGHLIGHTS.map((item, idx) => {
                    const nextColor = ENGINE_HIGHLIGHTS[idx + 1]?.color ?? '#cad6a4';
                    const isStageActive = idx === activeStage;
                    const isRevealed = idx <= activeStage;
                    const isArrowRevealed = idx < activeStage;

                    return (
                      <React.Fragment key={item.step}>
                        <motion.button
                          type="button"
                          onClick={() => handleSelectStage(idx)}
                          aria-hidden={!isRevealed}
                          tabIndex={isRevealed ? 0 : -1}
                          initial={{ opacity: 0, y: 18, scale: 0.96, filter: 'blur(4px)' }}
                          animate={
                            isRevealed
                              ? {
                                  opacity: isStageActive ? 1 : 0.58,
                                  y: 0,
                                  scale: isStageActive ? 1.02 : 0.985,
                                  filter: 'blur(0px)',
                                }
                              : {
                                  opacity: 0,
                                  y: 18,
                                  scale: 0.96,
                                  filter: 'blur(4px)',
                                }
                          }
                          transition={{
                            duration: isRevealed ? 0.55 : 0.3,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className={`group relative overflow-hidden w-full text-left p-4 sm:p-5 rounded-2xl bg-[#0a1324]/80 border backdrop-blur-xl transition-colors duration-300 ${
                            isRevealed
                              ? 'pointer-events-auto cursor-pointer hover:-translate-y-0.5'
                              : 'pointer-events-none select-none'
                          }`}
                          style={{
                            borderColor: isStageActive
                              ? `${item.color}aa`
                              : 'rgba(167, 183, 133, 0.22)',
                            boxShadow: isStageActive
                              ? `0 0 32px -6px ${item.color}66, inset 0 1px 0 ${item.color}38`
                              : '0 8px 24px -10px rgba(0, 0, 0, 0.45)',
                          }}
                        >
                          {/* Subtle active top-left radial glow */}
                          {isStageActive && (
                            <motion.span
                              aria-hidden="true"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.4 }}
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background: `radial-gradient(circle at 12% 50%, ${item.color}1f, transparent 62%)`,
                              }}
                            />
                          )}

                          <div className="relative z-10 flex items-center gap-4">
                            <div
                              className="flex items-center justify-center self-stretch py-0.5 border-r pr-3 shrink-0 transition-colors duration-300"
                              style={{
                                borderColor: isStageActive
                                  ? `${item.color}66`
                                  : 'rgba(255, 255, 255, 0.12)',
                              }}
                            >
                              <span
                                className="text-[10px] font-mono font-bold tracking-[0.22em] uppercase select-none leading-none"
                                style={{
                                  color: item.color,
                                  writingMode: 'vertical-rl',
                                  transform: 'rotate(180deg)',
                                }}
                              >
                                {item.step}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <p
                                className={`text-xs sm:text-sm font-medium leading-relaxed transition-colors duration-300 ${
                                  isStageActive ? 'text-[#e4edd0]' : 'text-[#cad6a4]/85'
                                }`}
                              >
                                {item.desc}
                              </p>
                            </div>
                          </div>

                          {/* Active stage progress bar synced to FeatureOrb's 2.8s step */}
                          {isStageActive && !orbPaused && (
                            <motion.span
                              key={`bar-${item.step}-${orbRotationStep}`}
                              aria-hidden="true"
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 2.8, ease: 'linear' }}
                              className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left"
                              style={{
                                background: `linear-gradient(90deg, ${item.color}, #cad6a4)`,
                                boxShadow: `0 0 8px ${item.color}99`,
                              }}
                            />
                          )}
                        </motion.button>

                        {idx < ENGINE_HIGHLIGHTS.length - 1 && (
                          <motion.div
                            aria-hidden="true"
                            initial={{ opacity: 0, scaleY: 0.35 }}
                            animate={
                              isArrowRevealed
                                ? { opacity: 1, scaleY: 1 }
                                : { opacity: 0, scaleY: 0.35 }
                            }
                            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                            className="origin-top"
                          >
                            <CurrentFlowArrow
                              fromColor={item.color}
                              toColor={nextColor}
                              delaySeconds={idx * 0.65}
                            />
                          </motion.div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="mt-5 text-center text-sm sm:text-base md:text-[17px] font-normal tracking-wide text-[#d7e3b3]/95">
              A 3-stage continuous execution loop powering your personalized career vessel.
            </p>
          </div>
        </section>
      </main>

      <HorizonBoatTrack
        progress={scrollProgress}
        activePanel={activePanel}
        panelLabels={PANEL_LABELS}
        onSelectPanel={scrollToPanel}
      />
    </div>
  );
}
