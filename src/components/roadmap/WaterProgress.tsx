import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { OliveBoatIcon } from '../icons/OliveBoatIcon';
import { drawRealisticFrozenIce } from './iceRenderer';
import './waterprogress.css';

interface IceShard {
  id: string;
  dx: number;
  dy: number;
  rotate: number;
  size: number;
  delay: number;
  points: string;
}


const SHARD_SHAPES = [
  '2,0 12,3 9,11 0,8',
  '5,0 13,6 7,13 0,6',
  '0,2 11,0 14,9 4,12',
  '3,0 10,2 12,11 1,9',
];

function createIceShards(burstId: number): IceShard[] {
  return Array.from({ length: 12 }, (_, idx) => ({
    id: `shard-${burstId}-${idx}`,
    dx: (Math.random() - 0.3) * 84,
    dy: -(18 + Math.random() * 42),
    rotate: (Math.random() - 0.5) * 320,
    size: 8 + Math.random() * 10,
    delay: Math.random() * 0.08,
    points: SHARD_SHAPES[idx % SHARD_SHAPES.length],
  }));
}

export default function WaterProgress({
  progressMeter
}: {
  progressMeter: number;
}) {
  const iceBarHeight = 42 ;
  const clamped = Math.max(0, Math.min(100, progressMeter));
  const waterWidth = clamped === 100 ? 100 : 10 + clamped * 0.9;
  const iceWidth = Math.max(0, 100 - waterWidth);

  const trackRef = useRef<HTMLDivElement>(null);
  const iceCanvasRef = useRef<HTMLCanvasElement>(null);
  const [trackWidth, setTrackWidth] = useState<number>(860);

  const prevProgressRef = useRef<number>(clamped);
  const burstCountRef = useRef<number>(0);
  const [shards, setShards] = useState<IceShard[]>([]);
  const [crackFlash, setCrackFlash] = useState(false);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const redraw = () => {
      const w = el.clientWidth || 860;
      setTrackWidth(w);
      if (iceCanvasRef.current) {
        drawRealisticFrozenIce(iceCanvasRef.current, w, iceBarHeight);
      }
    };

    redraw();
    const ro = new ResizeObserver(redraw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [iceBarHeight]);

  const hasIce = iceWidth > 0;

  useEffect(() => {
    if (hasIce && iceCanvasRef.current) {
      drawRealisticFrozenIce(iceCanvasRef.current, trackWidth, iceBarHeight);
    }
  }, [hasIce, trackWidth, iceBarHeight]);

  useEffect(() => {
    if (clamped > prevProgressRef.current) {
      burstCountRef.current += 1;
      setShards(createIceShards(burstCountRef.current));
      setCrackFlash(true);

      const clearFlash = setTimeout(() => setCrackFlash(false), 380);
      const clearShards = setTimeout(() => setShards([]), 950);

      prevProgressRef.current = clamped;
      return () => {
        clearTimeout(clearFlash);
        clearTimeout(clearShards);
      };
    }
    prevProgressRef.current = clamped;
  }, [clamped]);

  return (
    <div ref={trackRef} className="relative w-full overflow-visible h-[98px] mt-2">
      {/* Frozen black-ice slab (tucked 6px behind water edge for zero gap) */}
      {iceWidth > 0 && (
        <div
          className=" frozen-ice-bar absolute right-0 bottom-0 overflow-hidden transition-[width] duration-700 ease-out "
          style={{ width: `calc(${iceWidth}% + 6px)`, height: `${iceBarHeight}px` }}
        >
          <canvas
            ref={iceCanvasRef}
            aria-hidden="true"
            className="absolute right-0 top-0 pointer-events-none block"
            style={{ width: `${trackWidth}px`, height: `${iceBarHeight}px` }}
          />
        </div>
      )}

      {/* Ice-breaking shatter shards at water/ice boundary */}
      <div
        className="absolute bottom-3 z-30 pointer-events-none"
        style={{ left: `${waterWidth}%` }}
        aria-hidden="true"
      >
        <AnimatePresence>
          {crackFlash && (
            <motion.div
              key="crack-glow"
              initial={{ opacity: 0.95, scale: 0.4 }}
              animate={{ opacity: 0, scale: 2.4 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="absolute -left-5 -top-5 w-10 h-10 rounded-full bg-slate-200/75 blur-md"
            />
          )}

          {shards.map((shard) => (
            <motion.svg
              key={shard.id}
              width={shard.size}
              height={shard.size}
              viewBox="0 0 14 14"
              initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
              animate={{
                x: shard.dx,
                y: [0, shard.dy, shard.dy * 0.15 + 16],
                opacity: [1, 0.95, 0],
                scale: [1, 1.15, 0.45],
                rotate: shard.rotate,
              }}
              exit={{ opacity: 0 }}
              transition={{
                duration: 0.85,
                delay: shard.delay,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute -left-1.5 -top-1.5 drop-shadow-[0_0_6px_rgba(186,212,235,0.85)]"
            >
              <polygon
                points={shard.points}
                fill="rgba(205, 224, 240, 0.88)"
                stroke="#f1f5f9"
                strokeWidth="0.85"
              />
            </motion.svg>
          ))}
        </AnimatePresence>
      </div>

      {/* Thawed animated water layer + continuously sailing olive boat */}
      <div
        className="relative overflow-visible transition-[width] duration-700 ease-out h-[98px]"
        style={{ width: `${waterWidth}%` }}
      >
        <div className= "water-progress-wave" />

        <div
          className={
            clamped <= 10
                ? 'water-progress-boat-static'
                : 'water-progress-boat-sailing'
          }
        >
          <OliveBoatIcon
            className="h-18 w-22 sm:h-20 sm:w-24 drop-shadow-[0_6px_16px_rgba(202,214,164,0.42)]"
          />
        </div>
      </div>
    </div>
  );
}
