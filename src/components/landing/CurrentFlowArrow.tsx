import { useId } from 'react';

interface CurrentFlowArrowProps {
  fromColor: string;
  toColor: string;
  delaySeconds?: number;
}

export function CurrentFlowArrow({
  fromColor,
  toColor,
  delaySeconds = 0,
}: CurrentFlowArrowProps) {
  const gradId = `arrowGrad-${useId().replace(/:/g, '')}`;

  return (
    <div className="flex justify-center py-0.5" aria-hidden="true">
      <svg width="26" height="34" viewBox="0 0 26 34" fill="none" className="overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="13" y1="0" x2="13" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={fromColor} stopOpacity="0.65" />
            <stop offset="55%" stopColor="#cad6a4" stopOpacity="1" />
            <stop offset="100%" stopColor={toColor} stopOpacity="0.9" />
          </linearGradient>
        </defs>

        <line
          x1="13"
          y1="1"
          x2="13"
          y2="27"
          stroke="rgba(167, 183, 133, 0.25)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        <line
          x1="13"
          y1="1"
          x2="13"
          y2="27"
          stroke={`url(#${gradId})`}
          strokeWidth="2.4"
          strokeLinecap="round"
          className="current-flow-line"
          style={{
            animationDelay: `${delaySeconds}s`,
            filter: 'drop-shadow(0 0 6px rgba(202, 214, 164, 0.85))',
          }}
        />

        <circle
          cx="13"
          cy="2"
          r="2.6"
          fill="#eef4de"
          className="current-flow-dot"
          style={{
            animationDelay: `${delaySeconds}s`,
            filter: `drop-shadow(0 0 6px ${toColor})`,
          }}
        />

        <path
          d="M8.5 23.5L13 29L17.5 23.5"
          stroke="#cad6a4"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: 'drop-shadow(0 0 5px rgba(202, 214, 164, 0.65))' }}
        />
      </svg>
    </div>
  );
}
