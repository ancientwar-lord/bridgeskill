import { useId } from 'react';

interface OliveBoatIconProps {
  className?: string;
}

/* BridgeSkill olive sailboat SVG. */
export function OliveBoatIcon({ className = 'h-12 w-14' }: OliveBoatIconProps) {
  const uid = useId().replace(/:/g, '');
  const lightId = `boatLight-${uid}`;
  const mastId = `boatMast-${uid}`;
  const sailLeftId = `boatSailLeft-${uid}`;
  const sailRightId = `boatSailRight-${uid}`;
  const hullId = `boatHull-${uid}`;

  return (
    <svg className={className} viewBox="0 0 88 76" fill="none" aria-hidden="true">
      {/* Forked swallowtail flag */}
      <path
        d="M34.5 9.5C27.5 11.2 21.5 12.2 14.5 11.5C17.5 14.2 19 15.8 19.2 16.4C18 17.6 16.5 19.2 14.5 21C21.5 20.5 28 19.2 35.4 17.8L34.5 9.5Z"
        fill={`url(#${lightId})`}
      />
      {/* Mast */}
      <path d="M34.2 8.5L36.8 8.3L42.8 55.2L40.1 55.4L34.2 8.5Z" fill={`url(#${mastId})`} />
      {/* Left jib sail */}
      <path
        d="M33.2 22.8C29.5 34.5 22.2 44.5 12.6 52.8C19.8 51.2 27.6 50.8 36.2 51.4L33.2 22.8Z"
        fill={`url(#${sailLeftId})`}
      />
      {/* Right main sail */}
      <path
        d="M38.8 16.8C54.5 22.5 67 34.8 73.5 50.2C63 49.5 52.8 51.2 43.2 54.4L38.8 16.8Z"
        fill={`url(#${sailRightId})`}
      />
      {/* Deck rail */}
      <path
        d="M6.8 57.2C28 57.4 53.5 54.8 79.5 47.4C80.8 47.0 81.8 48.2 81.0 49.4C79.8 51.0 78.2 51.8 76.2 52.4C53.2 58.6 29.0 60.8 8.0 60.5C6.5 60.5 5.8 57.2 6.8 57.2Z"
        fill={`url(#${lightId})`}
      />
      {/* Hull */}
      <path
        d="M8.8 62.2C29.5 62.6 53.8 60.2 76.6 53.8C78.0 53.4 79.0 54.6 78.4 56.0C75.2 63.0 71.2 67.6 66.2 70.0C52.5 71.4 31.2 71.4 15.0 69.8C11.4 68.0 9.4 65.4 8.8 62.2Z"
        fill={`url(#${hullId})`}
      />
      <defs>
        <linearGradient id={lightId} x1="14" y1="9" x2="80" y2="55" gradientUnits="userSpaceOnUse">
          <stop stopColor="#cad6a4" />
          <stop offset="1" stopColor="#a7b785" />
        </linearGradient>
        <linearGradient id={mastId} x1="34" y1="8" x2="42" y2="55" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c5d19f" />
          <stop offset="1" stopColor="#8d9e6e" />
        </linearGradient>
        <linearGradient id={sailLeftId} x1="33" y1="23" x2="14" y2="53" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c7d4a1" />
          <stop offset="1" stopColor="#9cae7c" />
        </linearGradient>
        <linearGradient id={sailRightId} x1="39" y1="17" x2="72" y2="53" gradientUnits="userSpaceOnUse">
          <stop stopColor="#cfdba9" />
          <stop offset="1" stopColor="#9eb07e" />
        </linearGradient>
        <linearGradient id={hullId} x1="42" y1="53" x2="42" y2="71" gradientUnits="userSpaceOnUse">
          <stop stopColor="#b1c08d" />
          <stop offset="1" stopColor="#7f9062" />
        </linearGradient>
      </defs>
    </svg>
  );
}
