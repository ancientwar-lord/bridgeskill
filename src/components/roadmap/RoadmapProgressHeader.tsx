import WaterProgress from './WaterProgress';

interface AirFrostDot {
  left: string;
  top: string;
  size: number;
  opacity: number;
  glow?: boolean;
}

const AIR_FROST_DOTS: AirFrostDot[] = [
  { left: '3.8%', top: '34%', size: 1.5, opacity: 0.45 },
  { left: '12.4%', top: '76%', size: 1.5, opacity: 0.35 },
  { left: '19.6%', top: '52%', size: 3, opacity: 0.88, glow: true },
  { left: '21.1%', top: '40%', size: 1.5, opacity: 0.42 },
  { left: '27.8%', top: '26%', size: 1.5, opacity: 0.38 },
  { left: '34.6%', top: '14%', size: 3.2, opacity: 0.85, glow: true },
  { left: '34.9%', top: '68%', size: 3, opacity: 0.78, glow: true },
  { left: '37.2%', top: '82%', size: 1.5, opacity: 0.4 },
  { left: '41.8%', top: '36%', size: 1.8, opacity: 0.5 },
  { left: '43.4%', top: '12%', size: 1.5, opacity: 0.38 },
  { left: '53.5%', top: '58%', size: 1.5, opacity: 0.32 },
  { left: '66.2%', top: '24%', size: 1.6, opacity: 0.42 },
  { left: '74.1%', top: '16%', size: 3, opacity: 0.76, glow: true },
  { left: '74.4%', top: '66%', size: 2.8, opacity: 0.72, glow: true },
  { left: '83.6%', top: '32%', size: 2.2, opacity: 0.58 },
  { left: '88.9%', top: '64%', size: 2, opacity: 0.52 },
  { left: '95.2%', top: '18%', size: 1.6, opacity: 0.44 },
  { left: '97.4%', top: '54%', size: 1.8, opacity: 0.48 },
];

interface RoadmapProgressHeaderProps {
  completeSub: number;
  totalSub: number;
  overallProgress: number;
  dockedBottom?: boolean;
}

export function RoadmapProgressHeader({
  completeSub,
  totalSub,
  overallProgress,
  dockedBottom = false,
}: RoadmapProgressHeaderProps) {
  return (
    <header
      className={
        dockedBottom
          ? 'pointer-events-none absolute inset-x-0 bottom-0 z-20 w-full'
          : 'sticky top-3 z-20 mb-2'
      }
    >
      <div
        className={
          dockedBottom
            ? 'relative w-full overflow-hidden bg-transparent pt-2'
            : 'relative w-full overflow-hidden rounded-3xl border border-slate-500/20 bg-[#04060b]/98 pt-4 backdrop-blur-xl shadow-2xl'
        }
      >
        {/* Sparse, perfectly round snow/ice particles in the dark air above water & ice (non-docked card only) */}
        {!dockedBottom && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 bottom-[26px] overflow-hidden"
            aria-hidden="true"
          >
            {AIR_FROST_DOTS.map((dot, idx) => (
              <span
                key={idx}
                className="absolute block rounded-full bg-[#e8f1f8]"
                style={{
                  left: dot.left,
                  top: dot.top,
                  width: `${dot.size}px`,
                  height: `${dot.size}px`,
                  opacity: dot.opacity,
                  boxShadow: dot.glow ? '0 0 5px rgba(220, 236, 250, 0.65)' : undefined,
                }}
              />
            ))}
          </div>
        )}

        <div className="relative z-10 flex justify-between items-end px-4 sm:px-6">
          <span className="text-[11px] sm:text-xs font-mono font-bold text-slate-300 uppercase tracking-widest">
            Completed: {completeSub} / {totalSub}
          </span>
          <span className="text-[11px] sm:text-xs font-mono font-bold text-[#cad6a4] uppercase tracking-widest">
            {overallProgress}% Done
          </span>
        </div>

        <WaterProgress progressMeter={overallProgress} />

        <span
          className={`absolute left-1/2 -translate-x-1/2 text-[#e4edd0]/85 uppercase tracking-[0.16em] whitespace-nowrap pointer-events-none z-20 ${
            dockedBottom ? 'bottom-2.5 text-[11px] sm:text-xs' : 'bottom-1 text-[10px] sm:text-xs'
          }`}
        >
          {overallProgress === 100
            ? 'Congratulations! You succeeded in your journey!'
            : 'Keep going! Break the ice and navigate through your career'}
        </span>
      </div>
    </header>
  );
}
