import { memo, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import assets from '../data/assets.json';
import { getSceneGeometry, type SceneGeometry } from '../data/sceneInteractions';
import { SketchMotion } from './SketchMotion';
import { useTheme } from '../context/useTheme';

const MovingInk = memo(SketchMotion);

export type SketchSceneName =
  | 'hero-studio'
  | 'work-studio'
  | 'notes-studio'
  | 'about-studio'
  | 'contact-studio';

/** Restart only the throw. The underlying breeze keeps its phase. */
export function FlyingProp({ play }: { play: number }) {
  return (
    <span className="ambient ambient-flight" aria-hidden="true">
      <span key={play} className={play ? 'scene-prop is-launched' : 'scene-prop'} />
    </span>
  );
}

function useVisibleMotion() {
  const figure = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<'unseen' | 'playing' | 'paused'>('unseen');

  useEffect(() => {
    const element = figure.current;
    if (!element) return;
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    let visible = !('IntersectionObserver' in window);
    const sync = () => {
      const play = visible && !document.hidden && motion.matches;
      // Mount the SVG just before its first visible frame, then preserve its phase.
      setPhase(current => play ? 'playing' : current === 'unseen' ? 'unseen' : 'paused');
    };
    const observer = visible ? null : new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer?.observe(element);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return { figure, running: phase === 'playing', mounted: phase !== 'unseen' };
}

// Images already decoded before this component attaches (including hot
// updates) won't dispatch another load event. Check those on attachment too.
function showMovingInk(image: HTMLImageElement | null) {
  if (image?.complete && image.naturalWidth) image.dataset.loaded = 'true';
}

/**
 * Renders a frameless transparent-background B&W illustration with dedicated
 * light and dark ink WebP variants toggled purely via CSS (.dark). The figure
 * box preserves the asset's real aspect ratio so interactive hotspots and SVG
 * overlays stay aligned whether an illustration is 1:1 or 4:3.
 */
export function SketchIllustration({
  name,
  alt,
  eager = false,
  launches = 0,
  className = '',
  overlay,
}: {
  name: SketchSceneName;
  alt: string;
  eager?: boolean;
  launches?: number;
  className?: string;
  overlay?: (geometry: SceneGeometry) => ReactNode;
}) {
  const lightAsset = assets[`${name}-light`];
  const darkAsset = assets[`${name}-dark`];
  const { theme } = useTheme();
  const eagerLight = eager && theme === 'light';
  const eagerDark = eager && theme === 'dark';
  const geometry = getSceneGeometry(lightAsset.width, lightAsset.height);
  const { figure, running, mounted } = useVisibleMotion();
  const maskId = useId();
  const style = {
    aspectRatio: geometry.aspectRatio,
    '--art-mask': `url("#${maskId}")`,
    '--art-light': `url("${lightAsset.src}")`,
    '--art-dark': `url("${darkAsset.src}")`,
  } as CSSProperties;

  return (
    <span
      className={`sketch-figure ${className}`.trim()}
      ref={figure}
      style={style}
      data-scene={name}
      data-running={running}
    >
      <img
        {...lightAsset}
        alt={alt}
        className="asset sketch-img sketch-img-light"
        ref={showMovingInk}
        onLoad={event => showMovingInk(event.currentTarget)}
        loading={eagerLight ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eagerLight ? 'high' : undefined}
      />
      <img
        {...darkAsset}
        alt={alt}
        className="asset sketch-img sketch-img-dark"
        ref={showMovingInk}
        onLoad={event => showMovingInk(event.currentTarget)}
        loading={eagerDark ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eagerDark ? 'high' : undefined}
      />
      {mounted && <MovingInk scene={name} maskId={maskId} launches={launches} />}
      {overlay?.(geometry)}
    </span>
  );
}
