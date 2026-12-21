import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { BookOpen, Briefcase, BrainCircuit, Hexagon } from 'lucide-react';

const ORBIT_R = 152;
const SPOTLIGHT_DEG = 215;

// Rotating Learn  -> Explore  -> Apply
const STEPS = [
  {
    id: 'learn',
    number: '01',
    label: 'Learn',
    icon: BookOpen,
    details: 'Learn from the Personalized Roadmap',
    baseAngle: SPOTLIGHT_DEG,
    accent: '#f87171',
    accentLight: '#fca5a5',
    bg: 'bg-red-950/85',
    border: 'border-red-500/45',
    labelText: 'text-red-200',
  },
  {
    id: 'explore',
    number: '02',
    label: 'Explore',
    icon: BrainCircuit,
    details: 'Explore Concepts & Live Interview Traps',
    baseAngle: SPOTLIGHT_DEG - 120,
    accent: '#818cf8',
    accentLight: '#a5b4fc',
    bg: 'bg-indigo-950/85',
    border: 'border-indigo-500/45',
    labelText: 'text-indigo-200',
  },
  {
    id: 'apply',
    number: '03',
    label: 'Apply',
    icon: Briefcase,
    details: 'Apply to Opportunities Before the Deadline',
    baseAngle: SPOTLIGHT_DEG + 120,
    accent: '#10b981',
    accentLight: '#34d399',
    bg: 'bg-emerald-950/85',
    border: 'border-emerald-500/45',
    labelText: 'text-emerald-200',
  },
] as const;

const ORBIT_TRANSITION = {
  duration: 0.95,
  ease: [0.22, 1, 0.36, 1] as const,
};

interface FeatureOrbProps {
  isActivePanel?: boolean;
  rotationStep?: number;
  onStepForward?: () => void;
  onSelectStep?: (targetIndex: number) => void;
  isPaused?: boolean;
  onHoverChange?: (hovered: boolean) => void;
}

export default function FeatureOrb({
  isActivePanel = true,
  rotationStep: controlledStep,
  onStepForward,
  onSelectStep,
  isPaused: controlledPaused,
  onHoverChange,
}: FeatureOrbProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { amount: 0.2 });

  // Internal fallback state when used uncontrolled
  const [internalStep, setInternalStep] = useState(0);
  const [internalPaused, setInternalPaused] = useState(false);

  const rotationStep = controlledStep ?? internalStep;
  const isPaused = controlledPaused ?? internalPaused;

  const activeStep = ((rotationStep % STEPS.length) + STEPS.length) % STEPS.length;
  const rotationDeg = rotationStep * 120;

  const stepForward = () => {
    if (onStepForward) onStepForward();
    else setInternalStep((prev) => prev + 1);
  };

  useEffect(() => {
    if ((!isActivePanel && !isInView) || isPaused) return;

    const timer = setInterval(() => {
      if (onStepForward) onStepForward();
      else setInternalStep((prev) => prev + 1);
    }, 2800);

    return () => clearInterval(timer);
  }, [isActivePanel, isInView, isPaused, onStepForward]);

  // Clicking any step rotates forward clockwise to bring that node into the top-left spotlight
  const handleSelectStep = (targetIndex: number) => {
    if (onSelectStep) {
      onSelectStep(targetIndex);
      return;
    }
    const forwardDelta = (targetIndex - activeStep + STEPS.length) % STEPS.length;
    if (forwardDelta === 0) return;
    setInternalStep((prev) => prev + forwardDelta);
  };

  const handleHover = (hovered: boolean) => {
    if (onHoverChange) onHoverChange(hovered);
    else setInternalPaused(hovered);
  };

  const current = STEPS[activeStep];
  const activeColor = current.accent;

  // Fixed spotlight coordinates (top-left) for the banner
  const spotRad = (SPOTLIGHT_DEG * Math.PI) / 180;
  const spotX = Math.cos(spotRad) * ORBIT_R;
  const spotY = Math.sin(spotRad) * ORBIT_R;

  const cx = 300;
  const cy = 225;

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-[480px] mx-auto lg:mx-0 select-none"
      onMouseEnter={() => handleHover(true)}
      onMouseLeave={() => handleHover(false)}
    >
      {/* Orb Stage Canvas */}
      <div className="relative w-full h-[420px] sm:h-[450px] flex items-center justify-center overflow-visible">
        {/* Background Ambient Glow */}
        <div
          className="absolute inset-0 pointer-events-none transition-all duration-700 blur-[80px]"
          style={{
            background: `radial-gradient(circle at center, ${activeColor}22, transparent 65%)`,
          }}
        />

        {/* Orbit Track Rings */}
        <div
          className="absolute rounded-full border border-slate-800/70 pointer-events-none"
          style={{ width: ORBIT_R * 2, height: ORBIT_R * 2 }}
        />
        <div
          className="absolute rounded-full border border-dashed border-slate-800/45 pointer-events-none motion-safe:animate-[spin_60s_linear_infinite]"
          style={{ width: ORBIT_R * 2 + 56, height: ORBIT_R * 2 + 56 }}
        />

        {/* Rotating Orbit Wheel */}
        <motion.div
          animate={{ rotate: rotationDeg }}
          transition={ORBIT_TRANSITION}
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          {/* Connecting Curved Lines rotating seamlessly with the nodes */}
          <svg
            width="600"
            height="450"
            viewBox="0 0 600 450"
            className="absolute pointer-events-none overflow-visible"
            aria-hidden="true"
          >
            {STEPS.map((step, index) => {
              const isActive = index === activeStep;
              const rad = (step.baseAngle * Math.PI) / 180;
              const tx = cx + Math.cos(rad) * ORBIT_R;
              const ty = cy + Math.sin(rad) * ORBIT_R;
              const controlX = (cx + tx) / 2 + (ty - cy) * 0.22;
              const controlY = (cy + ty) / 2 - (tx - cx) * 0.22;
              const path = `M ${cx} ${cy} Q ${controlX} ${controlY} ${tx} ${ty}`;

              return (
                <g key={step.id}>
                  {/* Dim dashed background spoke */}
                  <path
                    d={path}
                    stroke="#1e293b"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    fill="none"
                  />

                  {/* Glowing active spoke + traveling pulse when node is in spotlight */}
                  {isActive && (
                    <>
                      <motion.path
                        key={`spoke-${step.id}-${rotationStep}`}
                        d={path}
                        stroke={step.accent}
                        strokeWidth={3}
                        strokeOpacity={0.95}
                        fill="none"
                        initial={{ pathLength: 0, opacity: 0.4 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.75, ease: 'easeInOut' }}
                      />
                      <motion.circle
                        r="4"
                        fill={step.accent}
                        filter="drop-shadow(0 0 6px rgba(255,255,255,0.85))"
                      >
                        <animateMotion path={path} dur="2s" repeatCount="indefinite" />
                      </motion.circle>
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {/* 3 Orbiting Nodes */}
          {STEPS.map((step, index) => {
            const isActive = index === activeStep;
            const StepIcon = step.icon;
            const rad = (step.baseAngle * Math.PI) / 180;
            const nx = Math.cos(rad) * ORBIT_R;
            const ny = Math.sin(rad) * ORBIT_R;

            return (
              <div
                key={step.id}
                className="absolute z-20 pointer-events-auto"
                style={{
                  left: '50%',
                  top: '50%',
                  transform: `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`,
                }}
              >
                <motion.div
                  animate={{ rotate: -rotationDeg }}
                  transition={ORBIT_TRANSITION}
                  className="flex flex-col items-center"
                >
                  <motion.button
                    type="button"
                    onClick={() => handleSelectStep(index)}
                    animate={{
                      scale: isActive ? 1.18 : 1,
                      borderColor: isActive ? step.accent : '#334155',
                      opacity: isActive ? 1 : 0.5,
                      boxShadow: isActive
                        ? `0 0 30px ${step.accent}66`
                        : '0 4px 12px rgba(0,0,0,0.4)',
                    }}
                    whileHover={{ scale: 1.15, opacity: 1 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl border-2 flex items-center justify-center bg-slate-950/90 cursor-pointer backdrop-blur-md relative transition-colors group"
                    aria-label={`Select ${step.label}`}
                  >
                    <StepIcon
                      className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-110"
                      color={isActive ? step.accent : '#64748b'}
                    />
                  </motion.button>

                  <span
                    className={`mt-2 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
                      isActive ? step.labelText : 'text-slate-500'
                    }`}
                  >
                    {step.label}
                  </span>
                </motion.div>
              </div>
            );
          })}
        </motion.div>

        {/* Fixed Top-Left Spotlight Banner — always lights up at Learn's position for whichever node arrives */}
        <div
          className="absolute z-30 pointer-events-none"
          style={{
            left: `calc(50% + ${spotX}px)`,
            top: `calc(50% + ${spotY}px - 54px)`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.94 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#141c13]/90 border border-[#cad6a4]/45 shadow-2xl px-4 py-3 rounded-2xl backdrop-blur-xl w-56 sm:w-64 text-center"
              style={{
                boxShadow: '0 12px 36px -8px rgba(167, 183, 133, 0.38)',
              }}
            >
              <p className="text-xs sm:text-sm font-semibold leading-snug text-[#e4edd0]">
                {current.details}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Central Core Hub — Active step color on box/hexagon, olive on SKILL CORE text */}
        <div className="relative z-20 flex flex-col items-center">
          <motion.button
            type="button"
            animate={{
              borderColor: activeColor,
              boxShadow: `0 0 45px -8px ${activeColor}88`,
            }}
            transition={{ duration: 0.5 }}
            className="w-24 h-24 sm:w-28 sm:h-28 bg-slate-950/90 border-2 rounded-3xl flex flex-col items-center justify-center relative cursor-pointer group backdrop-blur-md"
            onClick={stepForward}
            aria-label="Rotate Skill Core clockwise"
          >
            <div
              className="absolute inset-0 rounded-3xl opacity-30 motion-safe:animate-ping pointer-events-none"
              style={{ borderColor: activeColor, borderWidth: '1px' }}
            />
            <Hexagon
              className="w-10 h-10 transition-transform duration-300 group-hover:scale-110"
              color={activeColor}
            />
            <span
              className="text-[9px] font-mono font-semibold tracking-wider mt-1 uppercase transition-colors duration-300"
              style={{ color: activeColor }}
            >
              Skill Core
            </span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
