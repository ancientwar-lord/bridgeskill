import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';

interface UseStreamAutoScrollOptions {
  /** Monotonically increasing item/content count that triggers auto-scroll */
  itemCount: number;
  /** Whether auto-scrolling is currently enabled (e.g. while streaming) */
  enabled?: boolean;
  /** Distance from bottom (px) at which auto-scroll re-engages */
  bottomThreshold?: number;
}

/**
 * Smoothly auto-scrolls a container to the bottom as streamed items arrive,
 * without fighting the user when they manually scroll up.
 */
export function useStreamAutoScroll<T extends HTMLElement>({
  itemCount,
  enabled = true,
  bottomThreshold = 28,
}: UseStreamAutoScrollOptions) {
  const containerRef = useRef<T | null>(null);
  const prevCountRef = useRef(0);
  const shouldAutoScrollRef = useRef(true);
  const autoScrollingRef = useRef(false);
  const autoScrollTimerRef = useRef<number | null>(null);
  const lastScrollTopRef = useRef(0);

  const resetAutoScroll = useCallback(() => {
    shouldAutoScrollRef.current = true;
    prevCountRef.current = 0;
  }, []);

  const onWheel = useCallback((e: React.WheelEvent<T>) => {
    if (e.deltaY < 0) {
      shouldAutoScrollRef.current = false;
      autoScrollingRef.current = false;
    }
  }, []);

  const onScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;

    if (distanceFromBottom <= bottomThreshold) {
      shouldAutoScrollRef.current = true;
      autoScrollingRef.current = false;
    } else if (!autoScrollingRef.current && el.scrollTop < lastScrollTopRef.current - 4) {
      shouldAutoScrollRef.current = false;
    }

    lastScrollTopRef.current = el.scrollTop;
  }, [bottomThreshold]);

  useEffect(() => {
    if (!enabled) {
      prevCountRef.current = itemCount;
      return;
    }

    const grew = itemCount > prevCountRef.current;
    prevCountRef.current = itemCount;
    if (!grew || !shouldAutoScrollRef.current) return;

    const rafId = window.requestAnimationFrame(() => {
      const container = containerRef.current;
      if (!container || !shouldAutoScrollRef.current) return;

      autoScrollingRef.current = true;
      if (autoScrollTimerRef.current !== null) {
        window.clearTimeout(autoScrollTimerRef.current);
      }
      autoScrollTimerRef.current = window.setTimeout(() => {
        autoScrollingRef.current = false;
      }, 450);

      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [enabled, itemCount]);

  useEffect(() => {
    return () => {
      if (autoScrollTimerRef.current !== null) {
        window.clearTimeout(autoScrollTimerRef.current);
      }
    };
  }, []);

  return { containerRef, onScroll, onWheel, resetAutoScroll };
}
