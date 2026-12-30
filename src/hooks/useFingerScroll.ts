import { useCallback, useEffect, useRef } from 'react';
import type {
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';

interface FingerGesture {
  pointerId: number;
  startX: number;
  startY: number;
  startScroll: number;
  lastScroll: number;
  lastTime: number;
  velocity: number;
  dragging: boolean;
}

/**
 * Pointer-driven horizontal scrolling for touch, pen and mouse.
 * Vertical gestures are left to the browser so a card rail never traps page scrolling.
 */
export function useFingerScroll<T extends HTMLElement>(snap = true) {
  const ref = useRef<T>(null);
  const gestureRef = useRef<FingerGesture | null>(null);
  const animationRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  const stopMotion = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      stopMotion();
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    },
    [stopMotion]
  );

  const animateTo = useCallback(
    (target: number, duration = 240, onDone?: () => void) => {
      const el = ref.current;
      if (!el) return;
      stopMotion();
      const start = el.scrollLeft;
      const delta = target - start;
      if (Math.abs(delta) < 1) {
        onDone?.();
        return;
      }
      const startedAt = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.scrollLeft = start + delta * eased;
        if (progress < 1) {
          animationRef.current = requestAnimationFrame(tick);
        } else {
          animationRef.current = null;
          onDone?.();
        }
      };
      animationRef.current = requestAnimationFrame(tick);
    },
    [stopMotion]
  );

  const snapToNearest = useCallback(() => {
    const el = ref.current;
    if (!el || !snap) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>('[data-finger-snap]'));
    if (items.length === 0) return;
    const containerRect = el.getBoundingClientRect();
    const containerCenter = containerRect.left + containerRect.width / 2;
    let bestTarget = el.scrollLeft;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const item of items) {
      const rect = item.getBoundingClientRect();
      const itemCenter = rect.left + rect.width / 2;
      // This delta works for both LTR and RTL scrollLeft implementations.
      const candidate = el.scrollLeft + (itemCenter - containerCenter);
      const distance = Math.abs(candidate - el.scrollLeft);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestTarget = candidate;
      }
    }
    animateTo(bestTarget, 260);
  }, [animateTo, snap]);

  const runMomentum = useCallback(
    (initialVelocity: number) => {
      const el = ref.current;
      if (!el) return;
      stopMotion();
      let velocity = initialVelocity;
      let lastTime = performance.now();
      const startedAt = lastTime;
      const tick = (now: number) => {
        const elapsed = Math.min(32, Math.max(1, now - lastTime));
        lastTime = now;
        el.scrollLeft += velocity * (elapsed / 16);
        velocity *= Math.pow(0.92, elapsed / 16);
        if (now - startedAt > 520 || Math.abs(velocity) < 0.35) {
          animationRef.current = null;
          snapToNearest();
          return;
        }
        animationRef.current = requestAnimationFrame(tick);
      };
      animationRef.current = requestAnimationFrame(tick);
    },
    [snapToNearest, stopMotion]
  );

  const suppressNextClick = useCallback(() => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 240);
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<T>) => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      stopMotion();
      const el = ref.current;
      if (!el) return;
      gestureRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startScroll: el.scrollLeft,
        lastScroll: el.scrollLeft,
        lastTime: performance.now(),
        velocity: 0,
        dragging: false,
      };
    },
    [stopMotion]
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<T>) => {
      const gesture = gestureRef.current;
      const el = ref.current;
      if (!gesture || !el || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;

      if (!gesture.dragging) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15 || el.scrollWidth <= el.clientWidth + 2) {
          gestureRef.current = null;
          return;
        }
        gesture.dragging = true;
        el.classList.add('finger-scrolling');
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture is best-effort on older mobile browsers.
        }
      }

      event.preventDefault();
      const nextScroll = gesture.startScroll - dx;
      const now = performance.now();
      const elapsed = Math.max(1, now - gesture.lastTime);
      gesture.velocity = ((nextScroll - gesture.lastScroll) / elapsed) * 16;
      gesture.lastScroll = nextScroll;
      gesture.lastTime = now;
      el.scrollLeft = nextScroll;
    },
    []
  );

  const finishGesture = useCallback(
    (event: ReactPointerEvent<T>, cancelled = false) => {
      const gesture = gestureRef.current;
      const el = ref.current;
      if (!gesture || !el || gesture.pointerId !== event.pointerId) return;
      gestureRef.current = null;
      el.classList.remove('finger-scrolling');
      if (!gesture.dragging) return;

      try {
        if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore browsers that already released capture on cancellation.
      }
      suppressNextClick();
      const velocity = !cancelled && performance.now() - gesture.lastTime < 120 ? gesture.velocity : 0;
      if (Math.abs(velocity) > 0.55) runMomentum(velocity);
      else snapToNearest();
    },
    [runMomentum, snapToNearest, suppressNextClick]
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<T>) => finishGesture(event, false),
    [finishGesture]
  );
  const onPointerCancel = useCallback(
    (event: ReactPointerEvent<T>) => finishGesture(event, true),
    [finishGesture]
  );

  const onClickCapture = useCallback((event: ReactMouseEvent<T>) => {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClickRef.current = false;
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
  }, []);

  const onDragStart = useCallback((event: ReactDragEvent<T>) => event.preventDefault(), []);

  return {
    ref,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClickCapture,
    onDragStart,
  };
}
