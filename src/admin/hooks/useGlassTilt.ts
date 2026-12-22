import { useEffect, type RefObject } from 'react';

const TRACK_LERP = 0.36;
const SETTLE_LERP = 0.15;
const EPSILON = 0.001;
const MAX_TILT_X = 8.2;
const MAX_TILT_Y = 9;

export function useGlassTilt(ref: RefObject<HTMLElement | null>, ready: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let rafId = 0;
    let active = false;
    let curX = 0;
    let curY = 0;
    let curG = 0;
    let tgtX = 0;
    let tgtY = 0;
    let tgtG = 0;

    const apply = () => {
      el.style.setProperty('--art-rx', `${(-curY * MAX_TILT_X).toFixed(3)}deg`);
      el.style.setProperty('--art-ry', `${(curX * MAX_TILT_Y).toFixed(3)}deg`);
      el.style.setProperty('--art-px', curX.toFixed(4));
      el.style.setProperty('--art-py', curY.toFixed(4));
      el.style.setProperty('--art-x', `${(50 + curX * 50).toFixed(2)}%`);
      el.style.setProperty('--art-y', `${(50 + curY * 50).toFixed(2)}%`);
      el.style.setProperty('--glass-hx', `${(34 + curX * 26).toFixed(2)}%`);
      el.style.setProperty('--glass-hy', `${(14 + curY * 22).toFixed(2)}%`);
      el.style.setProperty('--art-glare', curG.toFixed(3));
    };

    const step = () => {
      const k = active ? TRACK_LERP : SETTLE_LERP;
      curX += (tgtX - curX) * k;
      curY += (tgtY - curY) * k;
      curG += (tgtG - curG) * (active ? 0.24 : 0.14);

      const settled =
        Math.abs(tgtX - curX) < EPSILON &&
        Math.abs(tgtY - curY) < EPSILON &&
        Math.abs(tgtG - curG) < EPSILON;

      if (settled) {
        curX = tgtX;
        curY = tgtY;
        curG = tgtG;
        apply();
        rafId = 0;
        if (!active) delete el.dataset.tracking;
        return;
      }

      apply();
      rafId = requestAnimationFrame(step);
    };

    const ensureLoop = () => {
      if (!rafId) rafId = requestAnimationFrame(step);
    };

    const updateTarget = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      tgtX = nx;
      tgtY = ny;
      tgtG = 1;
      active = true;
      el.dataset.tracking = 'true';
      ensureLoop();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion || event.pointerType !== 'mouse') return;
      updateTarget(event);
    };

    const handlePointerLeave = () => {
      active = false;
      tgtX = 0;
      tgtY = 0;
      tgtG = 0;
      if (!reducedMotion) ensureLoop();
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (!reducedMotion) return;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      active = false;
      curX = curY = curG = tgtX = tgtY = tgtG = 0;
      delete el.dataset.tracking;
      apply();
    };

    el.addEventListener('pointermove', handlePointerMove, { passive: true });
    el.addEventListener('pointerleave', handlePointerLeave);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener('pointermove', handlePointerMove);
      el.removeEventListener('pointerleave', handlePointerLeave);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, [ref, ready]);
}
