import { motion } from 'framer-motion';
import { OliveBoatIcon } from '../icons/OliveBoatIcon';
import '../roadmap/waterprogress.css';

interface BoatWaveLoaderProps {
  title?: string;
  /** Transparent backdrop with a subtle dark overlay (for loading) */
  overlay?: boolean;
  onCancel?: () => void;
  cancelLabel?: string;
}

const SKY_STARS = [
  { left: '22%', top: '20%', size: 2, opacity: 0.65 },
  { left: '38%', top: '14%', size: 1.5, opacity: 0.45 },
  { left: '62%', top: '18%', size: 2.2, opacity: 0.75 },
  { left: '76%', top: '28%', size: 1.5, opacity: 0.5 },
  { left: '28%', top: '36%', size: 1.5, opacity: 0.4 },
  { left: '52%', top: '26%', size: 1.8, opacity: 0.55 },
];

export function BoatWaveLoader({
  title = 'Starting your learning journey...',
  overlay = false,
  onCancel,
  cancelLabel = 'Cancel',
}: BoatWaveLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[60] flex h-dvh w-screen flex-col items-center justify-center gap-5 px-6 text-slate-100 ${
        overlay ? 'bg-black/45 backdrop-blur-[2px]' : 'bg-[#030713]/96 backdrop-blur-xl'
      }`}
    >
      {/* Subtle outer atmospheric glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#94b6c9]/10 blur-[110px]" />
      </div>

      {/* Telescope / Spyglass Outer Bezel */}
      <div className="relative z-10 flex items-center justify-center rounded-full p-3 border border-[#cad6a4]/20 bg-[#060d1c]/80 shadow-[0_0_80px_rgba(4,10,26,0.95),inset_0_0_24px_rgba(202,214,164,0.08)]">
        {/* Inner Circular Telescope Lens Viewport */}
        <div className="relative h-64 w-64 sm:h-72 sm:w-72 overflow-hidden rounded-full border-2 border-[#cad6a4]/35 bg-linear-to-b from-[#040916] via-[#091529] to-[#10233a] shadow-[inset_0_0_40px_rgba(2,6,18,0.9)]">
          {/* Subtle night-sky stars inside upper half of telescope */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-1/2">
            {SKY_STARS.map((star, idx) => (
              <span
                key={idx}
                className="absolute block rounded-full bg-[#e8f1f8]"
                style={{
                  left: star.left,
                  top: star.top,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  opacity: star.opacity,
                }}
              />
            ))}
          </div>

          {/* Boat gliding smoothly right behind the front water crest */}
          <motion.div
            className="absolute left-1/2 bottom-[32.5%] z-10 -ml-8 sm:-ml-9"
            animate={{
              x: [-68, 68, -68],
              y: [0, -3, 1, -2.5, 0],
              rotate: [-3, 3.5, -2, 3, -3],
            }}
            transition={{
              x: { duration: 11, repeat: Infinity, ease: 'easeInOut' },
              y: { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
              rotate: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
            }}
          >
            <OliveBoatIcon className="h-14 w-16 sm:h-16 sm:w-18 drop-shadow-[0_6px_14px_rgba(202,214,164,0.38)]" />
          </motion.div>

          {/* Animated Water Crest + Deep Water Fill down to circle bottom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[44%] flex flex-col justify-end"
          >
            {/* Animated wave surface */}
            <div className="water-progress-wave !static !h-10 !w-full shrink-0" />
            {/* Continuous deep water body touching bottom of circle */}
            <div
              className="flex-1 w-full -mt-px"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(56, 88, 112, 0.9) 0%, rgba(30, 56, 78, 0.96) 65%, rgba(16, 34, 52, 0.98) 100%)',
              }}
            />
          </div>

          {/* Submerged Text inside the water */}
          <div className="pointer-events-none absolute inset-x-0 bottom-[23%] z-30 flex justify-center px-6">
            <p className="text-center text-xs sm:text-sm font-bold tracking-wide text-[#e2f1fa]/90 drop-shadow-[0_2px_8px_rgba(4,16,32,0.9)]">
              {title}
            </p>
          </div>

          {/* Telescope Glass Vignette & Subtle Lens Reflection */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-40 rounded-full"
            style={{
              boxShadow:
                'inset 0 0 38px rgba(2, 6, 18, 0.85), inset 0 10px 24px rgba(202, 214, 164, 0.08)',
              background:
                'radial-gradient(circle at 28% 20%, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0) 42%)',
            }}
          />
        </div>
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="relative z-10 rounded-xl border border-white/15 bg-[#091224]/90 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-[#cad6a4]/60 hover:text-white cursor-pointer"
        >
          {cancelLabel}
        </button>
      )}
    </div>
  );
}
