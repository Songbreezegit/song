import { useLayoutEffect, useRef, useState } from 'react';

/** Keep the rows through the CSS collapse, but never render a closed archive. */
export function useArchivePresence(available: boolean) {
  const archiveRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');

  useLayoutEffect(() => {
    if (phase !== 'closing') return;
    // Only the archive's own transitions matter. Items can animate indefinitely.
    const exits = archiveRef.current?.getAnimations?.().filter(a => 'transitionProperty' in a) ?? [];
    if (!exits.length) {
      setPhase('closed');
      return;
    }
    let cancelled = false;
    Promise.allSettled(exits.map(exit => exit.finished)).then(() => {
      if (!cancelled) setPhase('closed');
    });
    return () => { cancelled = true; };
  }, [phase]);

  return {
    archiveRef,
    expanded: available && phase === 'open',
    mounted: available && phase !== 'closed',
    toggle: () => setPhase(current => current === 'open' ? 'closing' : 'open'),
  };
}
