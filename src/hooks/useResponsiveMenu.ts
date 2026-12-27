import { useLayoutEffect, useState } from 'react';

export function useResponsiveMenu(query: string) {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && matchMedia(query).matches);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const media = matchMedia(query);
    const update = () => {
      setCompact(media.matches);
      setOpen(false);
    };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  // A menu that's still fading out must already be outside the tab order.
  return { open, setOpen, inert: compact && !open };
}
