import { OliveBoatIcon } from './icons/OliveBoatIcon';

export function Topbar({ onNavigate }: { onNavigate?: (path: string) => void } = {}) {
  return (
    <header className="fixed top-0 inset-x-0 z-50 w-full px-0 pt-4 pb-2">
      <div className="mx-auto flex w-full max-w-[540px] flex-col">
        <div className="relative z-10 flex items-end justify-between gap-6 px-2 max-[480px]:gap-3 max-[480px]:px-1">
          {/* Topbaricon  */}
          <a
            href="/"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/');
              }
            }}
            aria-current="page"
            className="inline-flex items-end gap-1.5 rounded-lg no-underline"
          >
            <span className="pb-1 bg-linear-to-b from-[#f6f9fe] via-[#cfd9ea] to-[#7e91af] bg-clip-text font-serif text-[clamp(1.45rem,2.4vw,1.9rem)] leading-[0.92] font-bold tracking-[0.012em] text-transparent drop-shadow-[0_2px_5px_rgba(0,0,0,0.7)] forced-colors:bg-none forced-colors:text-[CanvasText]">
              <span className="text-[1.22em] leading-[0.85] tracking-[-0.02em]">B</span>
              ridgeSkill
            </span>

            <OliveBoatIcon className="-mb-[8px] h-[clamp(42px,4.2vw,52px)] w-[clamp(48px,4.8vw,60px)] shrink-0 drop-shadow-[0_4px_10px_rgba(148,182,201,0.3)] max-[480px]:-mb-[10px] max-[480px]:h-[34px] max-[480px]:w-[40px]" />
          </a>

          {/* Dashboard link */}
          <nav aria-label="Primary" className="pb-0 flex">
            <a
              href="/dashboard"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate('/dashboard');
                }
              }}
              className="inline-flex min-h-6 items-end rounded-lg font-serif text-[clamp(1.25rem,2vw,1.6rem)] leading-[0.95] font-bold tracking-[0.01em] text-[#94b6c9] no-underline drop-shadow-[0_2px_5px_rgba(0,0,0,0.7)] transition-colors duration-200 hover:text-[#d0e5f2] focus-visible:text-[#d0e5f2] motion-reduce:transition-none"
            >
              Dashboard
            </a>
          </nav>
        </div>

        {/* Front wave layered in front of the boat icon */}
        <svg
          className="pointer-events-none relative z-20 -mt-2 block h-[22px] w-full"
          viewBox="0 0 600 24"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 9C50 5 100 5 150 9S250 13 300 9S400 5 450 9S550 13 600 9"
            stroke="url(#waveCrest)"
            strokeWidth="2.2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M0 15C50 18 100 18 150 15S250 12 300 15S400 18 450 15S550 12 600 15"
            stroke="url(#waveRipple)"
            strokeWidth="1.2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <defs>
            <linearGradient id="waveCrest" x1="0" y1="9" x2="600" y2="9" gradientUnits="userSpaceOnUse">
              <stop stopColor="#143052" stopOpacity="0.65" />
              <stop offset="0.18" stopColor="#2a5a8c" />
              <stop offset="0.5" stopColor="#4682b4" />
              <stop offset="0.82" stopColor="#2a5a8c" />
              <stop offset="1" stopColor="#143052" stopOpacity="0.65" />
            </linearGradient>
            <linearGradient id="waveRipple" x1="0" y1="15" x2="600" y2="15" gradientUnits="userSpaceOnUse">
              <stop stopColor="#0f2341" stopOpacity="0.4" />
              <stop offset="0.5" stopColor="#2a5a8c" stopOpacity="0.75" />
              <stop offset="1" stopColor="#0f2341" stopOpacity="0.4" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </header>
  );
}
