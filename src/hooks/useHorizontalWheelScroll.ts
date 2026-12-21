import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Translates vertical mouse-wheel, trackpad, and ArrowLeft/ArrowRight input
 * into smooth horizontal scrolling across full-viewport panels.
 */
export function useHorizontalWheelScroll(panelCount: number) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const targetScrollRef = useRef<number>(0);
  const lerpRafRef = useRef<number>(0);
  const isLerpingRef = useRef<boolean>(false);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [activePanel, setActivePanel] = useState(0);

  const startSmoothScroll = useCallback(() => {
    if (isLerpingRef.current) return;
    isLerpingRef.current = true;

    const step = () => {
      const el = scrollerRef.current;
      if (!el) {
        isLerpingRef.current = false;
        return;
      }

      const diff = targetScrollRef.current - el.scrollLeft;
      if (Math.abs(diff) < 0.75) {
        el.scrollLeft = targetScrollRef.current;
        isLerpingRef.current = false;
        return;
      }

      el.scrollLeft += diff * 0.14;
      lerpRafRef.current = requestAnimationFrame(step);
    };

    lerpRafRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => {
    return () => cancelAnimationFrame(lerpRafRef.current);
  }, []);

  const scrollToPanel = useCallback(
    (index: number) => {
      const el = scrollerRef.current;
      if (!el) return;
      const clampedIndex = Math.max(0, Math.min(panelCount - 1, index));
      const maxScroll = el.scrollWidth - el.clientWidth;
      const targetLeft = Math.max(0, Math.min(maxScroll, clampedIndex * el.clientWidth));
      targetScrollRef.current = targetLeft;

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.scrollLeft = targetLeft;
      } else {
        startSmoothScroll();
      }
    },
    [panelCount, startSmoothScroll],
  );

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    let rafId = 0;
    const updateScroll = () => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      const progress = maxScroll > 0 ? el.scrollLeft / maxScroll : 0;
      setScrollProgress(Math.max(0, Math.min(1, progress)));
      setActivePanel(Math.round(progress * (panelCount - 1)));
      if (!isLerpingRef.current) {
        targetScrollRef.current = el.scrollLeft;
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateScroll);
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    updateScroll();

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [panelCount]);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const el = scrollerRef.current;
      if (!el) return;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;

      let rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) rawDelta *= 36;
      if (e.deltaMode === 2) rawDelta *= window.innerHeight;
      if (rawDelta === 0) return;

      e.preventDefault();

      if (!isLerpingRef.current) {
        targetScrollRef.current = el.scrollLeft;
      }

      targetScrollRef.current = Math.max(
        0,
        Math.min(maxScroll, targetScrollRef.current + rawDelta * 1.5),
      );

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.scrollLeft = targetScrollRef.current;
      } else {
        startSmoothScroll();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [startSmoothScroll]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollToPanel(activePanel + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollToPanel(activePanel - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePanel, scrollToPanel]);

  return { scrollerRef, scrollProgress, activePanel, scrollToPanel };
}
