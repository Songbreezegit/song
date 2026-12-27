import { useLayoutEffect, useRef } from 'react';

function canAnimate(el: HTMLElement | null): el is HTMLElement {
  return Boolean(el?.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/** Fade the current pane, swap once, then bring the new content in from the other side. */
export function useNoteSwap(current: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const shift = useRef(0);

  useLayoutEffect(() => {
    const el = ref.current;
    const offset = shift.current;
    shift.current = 0;
    if (offset && canAnimate(el)) {
      animation.current = el.animate([
        { opacity: 0, transform: `translateX(${offset}px)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 180, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    return () => {
      animation.current?.cancel();
      animation.current = null;
    };
  }, [current]);

  function swap(next: string | null, offset: number, commit: () => void) {
    const el = ref.current;
    animation.current?.cancel();
    animation.current = null;
    shift.current = 0;
    if (current === next) return;
    if (!canAnimate(el)) {
      commit();
      return;
    }
    const exit = el.animate([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateX(${-offset / 2}px)` },
    ], { duration: 80, easing: 'ease-in', fill: 'forwards' });
    animation.current = exit;
    exit.onfinish = () => {
      if (animation.current !== exit) return;
      shift.current = offset;
      commit();
    };
  }

  return { ref, swap };
}
