import { useEffect, useRef } from 'react';
import {
  createOceanState,
  initOceanParticles,
  renderOceanFrame,
  type OceanSimulationState,
} from './oceanEngine';
import './OceanCanvas.css';

interface OceanCanvasProps {
  /** 0 -> 1 horizontal scroll progress controlling storm intensity & lighthouse */
  scrollProgress: number;
  /** Disable rain particles and lightning flashes */
  disableRain?: boolean;
  /** Pause animation loop  */
  paused?: boolean;
}

export function OceanCanvas({
  scrollProgress,
  disableRain = false,
  paused = false,
}: OceanCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number>(0);
  const stateRef = useRef<OceanSimulationState>(createOceanState());

  const scrollRef = useRef(scrollProgress);
  const disableRainRef = useRef(disableRain);
  const pausedRef = useRef(paused);

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    disableRainRef.current = disableRain;
  }, [disableRain]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initOceanParticles(stateRef.current, window.innerWidth, window.innerHeight);
    };

    resize();
    window.addEventListener('resize', resize);

    let animating = true;
    const loop = () => {
      if (!animating) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.clearRect(0, 0, w, h);
      const isAtJourneyEnd = scrollRef.current >= 0.995;
      renderOceanFrame(ctx, stateRef.current, w, h, {
        scroll: scrollRef.current,
        disableRain: disableRainRef.current || isAtJourneyEnd,
        isStatic: prefersReducedMotion || pausedRef.current,
      });
      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);

    return () => {
      animating = false;
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="ocean-canvas-wrapper" aria-hidden="true">
      <canvas ref={canvasRef} className="ocean-canvas" />
    </div>
  );
}
