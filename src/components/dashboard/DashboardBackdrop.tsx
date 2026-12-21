const DASHBOARD_ICE_DOTS: ReadonlyArray<{
  left: string;
  top: string;
  size: number;
  opacity: number;
  glow?: boolean;
}> = [
  { left: '3%', top: '8%', size: 1.8, opacity: 0.45 },
  { left: '7%', top: '34%', size: 2.6, opacity: 0.72, glow: true },
  { left: '11%', top: '58%', size: 1.5, opacity: 0.38 },
  { left: '14%', top: '18%', size: 3, opacity: 0.78, glow: true },
  { left: '16%', top: '76%', size: 2.2, opacity: 0.56 },
  { left: '19%', top: '42%', size: 1.6, opacity: 0.4 },
  { left: '22%', top: '62%', size: 2.4, opacity: 0.65, glow: true },
  { left: '25%', top: '12%', size: 1.5, opacity: 0.38 },
  { left: '27%', top: '86%', size: 1.8, opacity: 0.46 },
  { left: '31%', top: '26%', size: 2.2, opacity: 0.54 },
  { left: '34%', top: '52%', size: 1.5, opacity: 0.36 },
  { left: '36%', top: '72%', size: 2.8, opacity: 0.74, glow: true },
  { left: '39%', top: '14%', size: 1.6, opacity: 0.42 },
  { left: '42%', top: '44%', size: 2.6, opacity: 0.68, glow: true },
  { left: '45%', top: '82%', size: 1.6, opacity: 0.4 },
  { left: '48%', top: '28%', size: 2, opacity: 0.52 },
  { left: '52%', top: '64%', size: 1.5, opacity: 0.38 },
  { left: '55%', top: '8%', size: 2.4, opacity: 0.66, glow: true },
  { left: '58%', top: '40%', size: 1.6, opacity: 0.4 },
  { left: '61%', top: '78%', size: 2.6, opacity: 0.7, glow: true },
  { left: '64%', top: '20%', size: 1.5, opacity: 0.38 },
  { left: '67%', top: '54%', size: 2.2, opacity: 0.58 },
  { left: '70%', top: '86%', size: 1.8, opacity: 0.46 },
  { left: '73%', top: '32%', size: 2.8, opacity: 0.74, glow: true },
  { left: '76%', top: '68%', size: 3.1, opacity: 0.78, glow: true },
  { left: '79%', top: '14%', size: 1.6, opacity: 0.42 },
  { left: '82%', top: '46%', size: 2, opacity: 0.54 },
  { left: '85%', top: '76%', size: 1.6, opacity: 0.4 },
  { left: '87%', top: '8%', size: 2.6, opacity: 0.72, glow: true },
  { left: '90%', top: '34%', size: 2.2, opacity: 0.6 },
  { left: '92%', top: '60%', size: 1.5, opacity: 0.4 },
  { left: '95%', top: '22%', size: 2.4, opacity: 0.68, glow: true },
  { left: '96%', top: '82%', size: 1.8, opacity: 0.48 },
  { left: '8%', top: '88%', size: 2.4, opacity: 0.62, glow: true },
  { left: '49%', top: '90%', size: 2, opacity: 0.52 },
  { left: '81%', top: '90%', size: 2.4, opacity: 0.64, glow: true },
];

export function DashboardBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-14 left-16 sm:left-56 right-0 bottom-0 z-0 overflow-hidden"
    >
      {DASHBOARD_ICE_DOTS.map((dot, idx) => (
        <span
          key={idx}
          className="absolute block rounded-full bg-[#e8f1f8]"
          style={{
            left: dot.left,
            top: dot.top,
            width: `${dot.size}px`,
            height: `${dot.size}px`,
            opacity: dot.opacity,
            boxShadow: dot.glow ? '0 0 6px rgba(220, 236, 250, 0.7)' : undefined,
          }}
        />
      ))}
    </div>
  );
}
