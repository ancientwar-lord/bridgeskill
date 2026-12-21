import { ArrowRight } from 'lucide-react';
import { OliveBoatIcon } from '../icons/OliveBoatIcon';

interface HorizonBoatTrackProps {
  /** 0 -> 1 horizontal scroll progress */
  progress: number;
  activePanel: number;
  panelLabels: string[];
  onSelectPanel: (index: number) => void;
}

export function HorizonBoatTrack({
  progress,
  activePanel,
  panelLabels,
  onSelectPanel,
}: HorizonBoatTrackProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const waterWidthPercent = 3 + clamped * 97;
  const boatWaveOffsetY = Math.sin(clamped * Math.PI * 4) * 5;

  return (
    <footer
      aria-label="Horizontal journey progress"
      className="fixed bottom-0 inset-x-0 z-40 pointer-events-none select-none"
    >
      {/* Chapter dots + subtle "Scroll to glide" cue */}
      <div className="flex items-center justify-center gap-3 mb-1">
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-full bg-[#0c1410]/70 border border-[#a7b785]/35 backdrop-blur-md">
          {panelLabels.map((label, idx) => {
            const isCurrent = idx === activePanel;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onSelectPanel(idx)}
                aria-label={`Jump to ${label}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  isCurrent
                    ? 'w-6 bg-[#cad6a4] shadow-[0_0_10px_rgba(202,214,164,0.75)]'
                    : 'w-2 bg-[#7f9062]/65 hover:bg-[#b1c08d]/90'
                }`}
              />
            );
          })}
        </div>

        {activePanel < panelLabels.length - 1 && (
          <button
            type="button"
            onClick={() => onSelectPanel(activePanel + 1)}
            style={{ opacity: Math.max(0, 1 - clamped * 3) }}
            className="pointer-events-auto inline-flex items-center gap-1.5 text-[10px] font-mono tracking-wider uppercase text-[#c5d19f]/75 hover:text-[#e4edd0] transition-colors cursor-pointer"
            aria-label="Scroll horizontally to next section"
          >
            <span>Scroll to glide</span>
            <ArrowRight className="w-3 h-3 text-[#cad6a4] scroll-cue-nudge" />
          </button>
        )}
      </div>

      {/* Bottom Wave Horizon & Sailing Boat Progress Track */}
      <div className="relative w-full h-16 sm:h-20 overflow-visible">
        <div
          aria-hidden="true"
          className="absolute bottom-3.5 sm:bottom-4 z-30 will-change-transform transition-transform duration-75 ease-out"
          style={{
            left: 0,
            transform: `translate3d(calc(4px + ${clamped} * (100vw - 100px)), ${boatWaveOffsetY}px, 0)`,
          }}
        >
          <div className="horizon-boat-rock">
            <OliveBoatIcon className="w-20 h-[72px] sm:w-24 sm:h-[84px] drop-shadow-[0_6px_16px_rgba(180,198,144,0.3)]" />
          </div>
        </div>

        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-11 overflow-hidden transition-[width] duration-75 ease-out"
          style={{ width: `${waterWidthPercent}%` }}
        >
          <div className="ocean-water-fill w-full h-full" />
        </div>

        <svg
          className="absolute bottom-0 inset-x-0 w-full h-12 z-20"
          viewBox="0 0 1440 48"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 24 C180 8, 360 40, 540 24 C720 8, 900 40, 1080 24 C1260 8, 1350 32, 1440 24"
            stroke="rgba(30, 60, 100, 0.55)"
            strokeWidth="2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          <defs>
            <clipPath id="horizonProgressClip">
              <rect x="0" y="0" width={`${waterWidthPercent * 14.4}`} height="48" />
            </clipPath>
            <linearGradient id="horizonWaterGrad" x1="0" y1="24" x2="1440" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#143052" />
              <stop offset="50%" stopColor="#2a5a8c" />
              <stop offset="100%" stopColor="#4682b4" />
            </linearGradient>
          </defs>

          <path
            d="M0 24 C180 8, 360 40, 540 24 C720 8, 900 40, 1080 24 C1260 8, 1350 32, 1440 24"
            stroke="url(#horizonWaterGrad)"
            strokeWidth="3"
            strokeLinecap="round"
            clipPath="url(#horizonProgressClip)"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 8px rgba(42, 90, 140, 0.85))' }}
          />
        </svg>
      </div>
    </footer>
  );
}
