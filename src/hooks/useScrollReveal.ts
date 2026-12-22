import { useEffect, useRef, useState } from 'react';

type Phase = 'hidden' | 'visible' | 'leaving';

const ENTER = 0.08;
const LEAVE = 0.44;
const REARM = 0.56;

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [edge, setEdge] = useState<'top' | 'bottom' | undefined>('bottom');
  const [phase, setPhase] = useState<Phase>(() =>
    typeof IntersectionObserver === 'undefined' ? 'visible' : 'hidden'
  );

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;

    const header = document.querySelector('.site-header')?.clientHeight ?? 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let shown = false;
    let canLeave = false;
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, intersectionRatio: ratio, boundingClientRect } of entries) {
        const side = boundingClientRect.top < header ? 'top' : 'bottom';
        // Only a complete exit resets the heading stroke and other child animations.
        if (!isIntersecting) {
          shown = canLeave = false;
          setEdge(side);
          setPhase('hidden');
        } else if (ratio >= REARM) {
          shown = canLeave = true;
          setPhase('visible');
        } else if (!shown && ratio >= ENTER) {
          shown = true;
          setPhase('visible');
        } else if (canLeave && ratio < LEAVE && !reduced.matches) {
          canLeave = false;
          setEdge(side);
          setPhase('leaving');
        }
      }
    }, { rootMargin: `-${header}px 0px 0px`, threshold: [0, ENTER, LEAVE, REARM] });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Listen only during an exit. Even a partially visible card must settle in focus.
  useEffect(() => {
    if (phase !== 'leaving') return;
    let idle: number;
    const settle = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        setPhase(current => current === 'leaving' ? 'visible' : current);
      }, 200);
    };
    settle();
    window.addEventListener('scroll', settle, { passive: true });
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener('scroll', settle);
    };
  }, [phase]);

  return { ref, phase, edge, clearEdge: () => setEdge(undefined) };
}
