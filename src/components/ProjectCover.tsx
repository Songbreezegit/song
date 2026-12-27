import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Sprout } from 'lucide-react';
import './ProjectCover.css';
import { safeImageUrl } from '../lib/safeUrl';

export interface ProjectCoverProps {
 src?: string | null;
 alt: string;
 fit?: 'cover' | 'contain';
 position?: CSSProperties['objectPosition'];
 blend?: 'soft' | 'none';
 defer?: boolean;
}

export function ProjectCover(props: ProjectCoverProps) {
 // Reset loading/error state when the source changes, without an effect.
 const src = safeImageUrl(props.src);
 return <CoverImage key={src ?? ''} {...props} src={src} />;
}

function CoverImage({ src, alt, fit = 'cover', position = 'center', blend = 'soft', defer = false }: ProjectCoverProps) {
 const frame = useRef<HTMLDivElement>(null);
 const [near, setNear] = useState(() => !defer || typeof IntersectionObserver === 'undefined');
 const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
 const hasImage = Boolean(src?.trim()) && status !== 'error';
 const ready = hasImage && status === 'loaded';

 // Native lazy loading can fetch multi-megabyte covers over a screen early.
 // Keep the exact frame and get a head start as the reader approaches it.
 useEffect(() => {
  if (near || !hasImage || !defer || !frame.current) return;
  const observer = new IntersectionObserver(entries => {
   if (entries.some(entry => entry.isIntersecting)) {
    observer.disconnect();
    setNear(true);
   }
  }, { rootMargin: window.innerWidth <= 600 ? '110px 0px' : '200px 0px' });
  observer.observe(frame.current);
  return () => observer.disconnect();
 }, [near, hasImage, defer]);

 return <div ref={frame} className="project-cover" data-state={hasImage ? status : 'fallback'} data-fit={fit} data-blend={blend}>
  <div className="project-cover-placeholder" role={hasImage ? undefined : 'img'} aria-label={hasImage ? undefined : `${alt}：暂无封面`} aria-hidden={hasImage ? true : undefined}>
   <Sprout aria-hidden="true" />
  </div>
  {ready ? <img className="project-cover-background" src={src!} alt="" aria-hidden="true" decoding="async" style={{ objectPosition: position }} /> : null}
  <div className="project-cover-overlay" aria-hidden="true" />
  {hasImage && (near || !defer) ? <div className="project-cover-foreground">
   <img className="project-cover-main" src={src!} alt={alt} loading="lazy" decoding="async" style={{ objectPosition: position }} onLoad={() => setStatus('loaded')} onError={() => setStatus('error')} />
  </div> : null}
 </div>;
}
