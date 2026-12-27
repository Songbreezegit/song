import { useEffect, useRef, type RefObject } from 'react';
import { dotWaveColors, mixRgb, type Rgb } from '../lib/dotWaveColors';

interface Palette {
  base: Rgb;
  coral: Rgb;
  rose: Rgb;
  peach: Rgb;
  baseAlpha: number;
  peakAlpha: number;
}

interface RippleWave {
  x: number;
  y: number;
  bornAt: number;
  speed: number;
  life: number;
  strength: number;
}

const LIGHT_PALETTE: Palette = {
  base: [96, 96, 112],
  coral: [234, 90, 40],
  rose: [224, 64, 118],
  peach: [248, 152, 92],
  baseAlpha: 0.09,
  peakAlpha: 0.26,
};

const DARK_PALETTE: Palette = {
  base: [188, 188, 206],
  coral: [255, 146, 102],
  rose: [255, 122, 166],
  peach: [255, 190, 140],
  baseAlpha: 0.1,
  peakAlpha: 0.32,
};

function makeColors(palette: Palette) {
  return dotWaveColors(palette.base, hue => {
    if (hue < 0.36) return mixRgb(palette.coral, palette.rose, hue / 0.36);
    if (hue < 0.72) return mixRgb(palette.rose, palette.peach, (hue - 0.36) / 0.36);
    return mixRgb(palette.peach, palette.coral, (hue - 0.72) / 0.28);
  });
}

/**
 * Ambient dot-matrix wave echoing the admin console's kinetic backdrop,
 * tuned strictly to neutral studio gray, coral-orange, and rose-pink.
 */
export function PublicDotWaveCanvas({ hostRef, paused = false }: {
  hostRef: RefObject<HTMLElement | null>;
  paused?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setPaused = useRef<((value: boolean) => void) | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let palette = document.documentElement.classList.contains('dark') ? DARK_PALETTE : LIGHT_PALETTE;
    let colors = makeColors(palette);
    let width = 0;
    let height = 0;
    let isMobile = false;
    let spacing = 32;
    let dpr = 1;
    let rafId = 0;
    let lastFrame = -Infinity;
    let startTime = performance.now();
    let suspendedAt: number | null = null;
    let covered = false;
    let scrolling = false;
    let lastY = scrollY;
    let lastScroll = 0;
    let lastFastScroll = 0;
    let resumeTimer = 0;

    const pointer = {
      active: false,
      targetX: 0,
      targetY: 0,
      x: 0,
      y: 0,
      strength: 0,
    };

    const ripples: RippleWave[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, nextWidth <= 760 ? 1.25 : 1.5);
      // The first ResizeObserver notification must not clear the bitmap a second time.
      if (width === nextWidth && height === nextHeight && dpr === nextDpr) return false;
      width = nextWidth;
      height = nextHeight;
      isMobile = width <= 760;
      spacing = Math.max(isMobile ? 34 : 30, Math.ceil(Math.sqrt((width * height) / 1850)));
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    const drawFrame = (nowMs: number, animate: boolean) => {
      if (width === 0 || height === 0) return;
      lastFrame = nowMs;
      ctx.clearRect(0, 0, width, height);

      const t = animate ? (nowMs - startTime) * 0.001 : 0;

      if (animate && !isMobile) {
        const targetStrength = pointer.active ? 1 : 0;
        pointer.strength += (targetStrength - pointer.strength) * 0.1;
        if (pointer.active) {
          pointer.x += (pointer.targetX - pointer.x) * 0.16;
          pointer.y += (pointer.targetY - pointer.y) * 0.16;
        }
      } else {
        pointer.strength = 0;
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        if ((nowMs - ripples[i].bornAt) * 0.001 > ripples[i].life) ripples.splice(i, 1);
      }

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) * 0.5;
      const offsetY = (height - (rows - 1) * spacing) * 0.5;
      const pointerSigmaSq = 2 * 140 * 140;
      const amp = isMobile ? 2.6 : 4.2;
      const bandWidth = isMobile ? 42 : 56;

      for (let row = 0; row < rows; row++) {
        const baseY = offsetY + row * spacing;
        const sway = Math.cos(baseY * 0.008 - t * 0.65) * amp * 0.45;
        const rowHue = baseY / height * 0.35 + t * 0.04;
        for (let col = 0; col < cols; col++) {
          const baseX = offsetX + col * spacing;
          let drawX = baseX;
          let drawY = baseY;
          let crest = 0;
          let pointerBoost = 0;
          let rippleBoost = 0;

          if (animate) {
            const diagWave = Math.sin(baseX * 0.0075 + baseY * 0.0052 - t * 1.05);
            const crossWave = Math.sin(baseX * 0.004 - baseY * 0.0085 + t * 0.8);
            const normalized = ((diagWave * 0.62 + crossWave * 0.38) + 1) * 0.5;
            crest = normalized * normalized;

            drawX += sway * crest;
            drawY += (0.5 - normalized) * amp;

            if (pointer.strength > 0.01) {
              const pdx = baseX - pointer.x;
              const pdy = baseY - pointer.y;
              const pDistSq = pdx * pdx + pdy * pdy;
              if (pDistSq < 260 * 260) {
                const pDist = Math.sqrt(pDistSq) || 1;
                const falloff = Math.exp(-pDistSq / pointerSigmaSq) * pointer.strength;
                drawX += (pdx / pDist) * falloff * 10;
                drawY += (pdy / pDist) * falloff * 10;
                pointerBoost = falloff;
              }
            }

            for (let r = 0; r < ripples.length; r++) {
              const wave = ripples[r];
              const age = (nowMs - wave.bornAt) * 0.001;
              const progress = age / wave.life;
              if (progress <= 0 || progress >= 1) continue;
              const rdx = baseX - wave.x;
              const rdy = baseY - wave.y;
              const rDist = Math.sqrt(rdx * rdx + rdy * rdy) || 1;
              const delta = rDist - age * wave.speed;
              if (Math.abs(delta) > bandWidth * 2) continue;
              const envelope = Math.exp(-(delta * delta) / (2 * bandWidth * bandWidth * 0.28));
              const energy = envelope * (1 - progress) * (1 - progress) * wave.strength;
              drawX += (rdx / rDist) * energy * 9;
              drawY += (rdy / rDist) * energy * 9;
              if (energy > rippleBoost) rippleBoost = energy;
            }
          }

          const radius = 1 + crest * (isMobile ? 1.15 : 1.5) + pointerBoost * 1.8 + rippleBoost * 2.1;
          const colorBlend = Math.min(1, crest * 0.8 + pointerBoost * 0.9 + rippleBoost);
          const alpha = Math.min(0.86, palette.baseAlpha + (palette.peakAlpha - palette.baseAlpha) * crest + pointerBoost * 0.3 + rippleBoost * 0.4);
          if (alpha <= 0.02) continue;

          ctx.fillStyle = colors(baseX / width * 0.65 + rowHue, colorBlend);
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (nowMs: number) => {
      if (nowMs - lastFrame >= (isMobile ? 1000 / 18 : 1000 / 28) - 1) {
        drawFrame(nowMs, true);
      }
      rafId = requestAnimationFrame(tick);
    };

    const syncRunning = () => {
      const paused = reducedMotion || covered || scrolling || document.visibilityState !== 'visible';
      host.toggleAttribute('data-ambient-paused', paused);
      if (paused) {
        stopLoop();
        suspendedAt ??= performance.now();
        return;
      }
      if (suspendedAt !== null) {
        // Reuse the last frame while covered or moving quickly. Resume at the same wave phase.
        const elapsed = performance.now() - suspendedAt;
        startTime += elapsed;
        for (const wave of ripples) wave.bornAt += elapsed;
        suspendedAt = null;
      }
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const resume = () => {
      window.clearTimeout(resumeTimer);
      scrolling = false;
      syncRunning();
    };
    const checkScroll = () => {
      const remaining = lastFastScroll + 110 - performance.now();
      if (remaining > 0) resumeTimer = window.setTimeout(checkScroll, remaining);
      else resume();
    };
    const handleScroll = () => {
      const y = scrollY;
      const now = performance.now();
      const dt = now - lastScroll;
      const distance = Math.abs(y - lastY);
      lastScroll = now;
      lastY = y;
      // Only sustained fast motion needs the extra headroom. A slow read or a
      // single anchor jump leaves the drawings running. Use one timer per burst.
      if (covered || reducedMotion || dt > 100 || distance < Math.max(4, dt)) return;
      lastFastScroll = now;
      if (scrolling) return;
      scrolling = true;
      syncRunning();
      resumeTimer = window.setTimeout(checkScroll, 110);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion || covered || isMobile || event.pointerType !== 'mouse') return;
      if (!pointer.active) {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
      }
      pointer.active = true;
      pointer.targetX = event.clientX;
      pointer.targetY = event.clientY;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleHostClick = (event: MouseEvent) => {
      if (scrolling) resume();
      if (reducedMotion || covered || !event.detail) return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target as HTMLElement;
      if (target.closest('a,button,label,input,select,textarea,summary,dialog,[role="dialog"]')) return;
      const maxRipples = isMobile ? 2 : 4;
      if (ripples.length >= maxRipples) ripples.shift();
      ripples.push({
        x: event.clientX,
        y: event.clientY,
        bornAt: performance.now(),
        speed: isMobile ? 200 : 270,
        life: isMobile ? 1.4 : 1.7,
        strength: 0.9,
      });
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) {
        ripples.length = 0;
        pointer.active = false;
        drawFrame(performance.now(), false);
      }
      syncRunning();
    };

    setPaused.current = value => {
      if (covered === value) return;
      covered = value;
      if (covered) pointer.active = false;
      syncRunning();
    };

    const resizeObserver = new ResizeObserver(() => {
      if (resize()) drawFrame(suspendedAt ?? performance.now(), !reducedMotion);
    });
    resizeObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      const next = document.documentElement.classList.contains('dark') ? DARK_PALETTE : LIGHT_PALETTE;
      if (next === palette) return;
      palette = next;
      colors = makeColors(palette);
      if (suspendedAt !== null) drawFrame(suspendedAt, !reducedMotion);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    host.addEventListener('pointermove', handlePointerMove, { passive: true });
    host.addEventListener('pointerleave', handlePointerLeave);
    host.addEventListener('click', handleHostClick);
    window.addEventListener('scroll', handleScroll, { passive: true });
    motionQuery.addEventListener('change', handleMotionChange);
    document.addEventListener('visibilitychange', syncRunning);

    resize();
    drawFrame(startTime, !reducedMotion);
    syncRunning();

    return () => {
      setPaused.current = null;
      window.clearTimeout(resumeTimer);
      window.removeEventListener('scroll', handleScroll);
      host.removeAttribute('data-ambient-paused');
      stopLoop();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerleave', handlePointerLeave);
      host.removeEventListener('click', handleHostClick);
      motionQuery.removeEventListener('change', handleMotionChange);
      document.removeEventListener('visibilitychange', syncRunning);
    };
  }, [hostRef]);

  useEffect(() => {
    // History changes before the dialog finishes refocusing the page.
    const dialog = !paused && hostRef.current?.querySelector('dialog[open][data-closing]');
    if (dialog) {
      const resume = () => setPaused.current?.(false);
      dialog.addEventListener('close', resume, { once: true });
      return () => dialog.removeEventListener('close', resume);
    }
    setPaused.current?.(paused);
  }, [hostRef, paused]);

  return <canvas ref={canvasRef} className="studio-dot-wave" aria-hidden="true" />;
}
