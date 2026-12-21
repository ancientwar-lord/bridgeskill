export function YoutubeIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1.5" y="5" width="21" height="14" rx="4" fill="#ff0033" />
      <path d="M10 9.2v5.6l5-2.8-5-2.8Z" fill="#fff" />
    </svg>
  );
}
