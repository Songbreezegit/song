import { useEffect, useRef, type RefObject } from 'react';

type Rgb = readonly [number, number, number];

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
  baseAlpha: 0.11,
  peakAlpha: 0.38,
};

const DARK_PALETTE: Palette = {
  base: [188, 188, 206],
  coral: [255, 146, 102],
  rose: [255, 122, 166],
  peach: [255, 190, 140],
  baseAlpha: 0.1,
  peakAlpha: 0.42,
};

function mixRgb(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function sampleAccent(palette: Palette, u: number): [number, number, number] {
  const wrapped = ((u % 1) + 1) % 1;
  if (wrapped < 0.36) return mixRgb(palette.coral, palette.rose, wrapped / 0.36);
  if (wrapped < 0.72) return mixRgb(palette.rose, palette.peach, (wrapped - 0.36) / 0.36);
  return mixRgb(palette.peach, palette.coral, (wrapped - 0.72) / 0.28);
}

/**
 * Ambient dot-matrix wave echoing the admin console's kinetic backdrop,
 * tuned strictly to neutral studio gray, coral-orange, and rose-pink.
 */
export function PublicDotWaveCanvas({ hostRef }: { hostRef: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let isDark = document.documentElement.classList.contains('dark');
    let width = 0;
    let height = 0;
    let isMobile = false;
    let spacing = 32;
    let dpr = 1;
    let rafId = 0;
    let lastFrame = -Infinity;
    let startTime = performance.now();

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
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      isMobile = width <= 760;
      spacing = Math.max(isMobile ? 34 : 30, Math.ceil(Math.sqrt((width * height) / 1850)));
      dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (nowMs: number, animate: boolean) => {
      if (width === 0 || height === 0) return;
      ctx.clearRect(0, 0, width, height);

      const t = animate ? (nowMs - startTime) * 0.001 : 0;
      const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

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

      for (let row = 0; row < rows; row++) {
        const baseY = offsetY + row * spacing;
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

            const amp = isMobile ? 2.6 : 4.2;
            drawX += Math.cos(baseY * 0.008 - t * 0.65) * amp * 0.45 * crest;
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
              const bandWidth = isMobile ? 42 : 56;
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
          const accent = sampleAccent(palette, baseX / Math.max(1, width) * 0.65 + baseY / Math.max(1, height) * 0.35 + t * 0.04);
          const rgb = mixRgb(palette.base, accent, colorBlend);
          const alpha = Math.min(0.86, palette.baseAlpha + (palette.peakAlpha - palette.baseAlpha) * crest + pointerBoost * 0.3 + rippleBoost * 0.4);
          if (alpha <= 0.02) continue;

          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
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
        lastFrame = nowMs;
      }
      rafId = requestAnimationFrame(tick);
    };

    const syncRunning = () => {
      stopLoop();
      if (reducedMotion) {
        drawFrame(performance.now(), false);
        return;
      }
      if (document.visibilityState === 'visible') rafId = requestAnimationFrame(tick);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion || isMobile || event.pointerType !== 'mouse') return;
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
      if (reducedMotion || !event.detail) return;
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
      if (!reducedMotion) startTime = performance.now();
      syncRunning();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !reducedMotion) syncRunning();
      else stopLoop();
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reducedMotion || document.visibilityState !== 'visible') drawFrame(performance.now(), false);
    });
    resizeObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains('dark');
      if (nextDark === isDark) return;
      isDark = nextDark;
      if (reducedMotion) drawFrame(performance.now(), false);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    host.addEventListener('pointermove', handlePointerMove, { passive: true });
    host.addEventListener('pointerleave', handlePointerLeave);
    host.addEventListener('click', handleHostClick);
    motionQuery.addEventListener('change', handleMotionChange);
    document.addEventListener('visibilitychange', handleVisibility);

    resize();
    syncRunning();

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerleave', handlePointerLeave);
      host.removeEventListener('click', handleHostClick);
      motionQuery.removeEventListener('change', handleMotionChange);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hostRef]);

  return <canvas ref={canvasRef} className="studio-dot-wave" aria-hidden="true" />;
}
