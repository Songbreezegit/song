import { useEffect, useRef, type RefObject } from 'react';
import { dotWaveColors, mixRgb, type Rgb } from '../../lib/dotWaveColors';

interface Palette {
  base: Rgb;
  indigo: Rgb;
  rose: Rgb;
  amber: Rgb;
  ripple: Rgb;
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
  base: [98, 100, 138],
  indigo: [104, 100, 240],
  rose: [236, 82, 138],
  amber: [240, 152, 52],
  ripple: [232, 178, 22],
  baseAlpha: 0.2,
  peakAlpha: 0.78,
};

const DARK_PALETTE: Palette = {
  base: [186, 190, 226],
  indigo: [152, 148, 255],
  rose: [255, 118, 166],
  amber: [255, 192, 92],
  ripple: [255, 240, 96],
  baseAlpha: 0.17,
  peakAlpha: 0.86,
};

function sampleAccent(palette: Palette, u: number): Rgb {
  const wrapped = ((u % 1) + 1) % 1;
  if (wrapped < 0.34) return mixRgb(palette.indigo, palette.rose, wrapped / 0.34);
  if (wrapped < 0.68) return mixRgb(palette.rose, palette.amber, (wrapped - 0.34) / 0.34);
  return mixRgb(palette.amber, palette.indigo, (wrapped - 0.68) / 0.32);
}

export function AdminDotWaveCanvas({ hostRef, workspace = false }: {
  hostRef: RefObject<HTMLElement | null>;
  workspace?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;
    let palette = document.documentElement.classList.contains('dark') ? DARK_PALETTE : LIGHT_PALETTE;
    let colors = dotWaveColors(palette.base, hue => sampleAccent(palette, hue));
    let width = 0;
    let height = 0;
    let isMobile = false;
    let spacing = 30;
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

    // The console may be many screens tall. Its fixed canvas uses viewport coordinates.
    const surface = workspace ? canvas : host;
    const resize = () => {
      const rect = surface.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, workspace ? 1.25 : nextWidth <= 760 ? 1.5 : 2);
      if (width === nextWidth && height === nextHeight && dpr === nextDpr) return false;
      width = nextWidth;
      height = nextHeight;
      isMobile = width <= 760;
      spacing = workspace ? Math.max(isMobile ? 32 : 28, Math.ceil(Math.sqrt(width * height / 2000))) : isMobile ? 34 : 30;
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    const drawFrame = (nowMs: number, animate: boolean) => {
      if (width === 0 || height === 0) return;
      ctx.clearRect(0, 0, width, height);

      const t = animate ? (nowMs - startTime) * 0.001 : 0;

      // Smoothly track mouse pointer on desktop with gentle inertia.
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

      // Prune expired ripples.
      for (let i = ripples.length - 1; i >= 0; i--) {
        if ((nowMs - ripples[i].bornAt) * 0.001 > ripples[i].life) {
          ripples.splice(i, 1);
        }
      }

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) * 0.5;
      const offsetY = (height - (rows - 1) * spacing) * 0.5;
      const centerX = width * 0.5;
      const centerY = height * 0.5;
      const clockOriginX = isMobile ? width * 0.72 : width * 0.37;
      const clockOriginY = isMobile ? height * 0.22 : height * 0.49;
      const maxEdgeX = Math.max(1, width * 0.56);
      const maxEdgeY = Math.max(1, height * 0.58);
      const pointerSigmaSq = 2 * 145 * 145;
      const amp = isMobile ? 3.2 : 5.4;
      const bandWidth = isMobile ? 46 : 58;
      const maxDotGain = isMobile ? 1.55 : 2.15;

      for (let row = 0; row < rows; row++) {
        const baseY = offsetY + row * spacing;
        const rowSway = Math.cos(baseY * 0.009 - t * 0.75) * (amp * 0.42);
        const rowHue = baseY / height * 0.35 + t * 0.045;
        const ny = (baseY - centerY) / maxEdgeY;
        const nySq = ny * ny;

        for (let col = 0; col < cols; col++) {
          const baseX = offsetX + col * spacing;
          const nx = (baseX - centerX) / maxEdgeX;
          const edgeDist = Math.sqrt(nx * nx + nySq);
          if (edgeDist > 1.24) continue;

          // Keep dots soft behind the centered cards, vivid across the open wings,
          // and feathered cleanly near the outer frame.
          const outerFade = edgeDist < 0.76 ? 1 : Math.max(0, 1 - (edgeDist - 0.76) / 0.48);
          const centerQuiet = isMobile ? 0.62 : 0.48;
          const centerLift = Math.min(1, edgeDist / 0.68);
          const fieldMask = workspace ? 0.7 + 0.3 * centerLift : outerFade * (centerQuiet + (1 - centerQuiet) * centerLift);
          if (fieldMask <= 0.02) continue;

          let drawX = baseX;
          let drawY = baseY;
          let crest = 0;
          let pointerBoost = 0;
          let rippleBoost = 0;

          if (animate) {
            const dxClock = baseX - clockOriginX;
            const dyClock = baseY - clockOriginY;
            const clockDist = Math.sqrt(dxClock * dxClock + dyClock * dyClock);

            // Overlapping diagonal silk swell + radial breath emanating from the clock card.
            const diagWave = Math.sin(baseX * 0.0085 + baseY * 0.0056 - t * 1.22);
            const radialWave = Math.sin(clockDist * 0.0145 - t * 1.58);
            const combined = diagWave * 0.58 + radialWave * 0.42;
            const normalized = (combined + 1) * 0.5;
            crest = normalized * normalized;

            drawX += rowSway * crest;
            drawY += (0.5 - normalized) * amp * 1.35;

            if (pointer.strength > 0.01) {
              const pdx = baseX - pointer.x;
              const pdy = baseY - pointer.y;
              const pDistSq = pdx * pdx + pdy * pdy;
              if (pDistSq < 280 * 280) {
                const pDist = Math.sqrt(pDistSq) || 1;
                const falloff = Math.exp(-pDistSq / pointerSigmaSq) * pointer.strength;
                const sway = Math.sin(pDist * 0.045 - t * 3.1) * 6 + 6;
                drawX += (pdx / pDist) * falloff * sway;
                drawY += (pdy / pDist) * falloff * sway;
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
              const ringRadius = age * wave.speed;
              const delta = rDist - ringRadius;
              if (Math.abs(delta) > bandWidth * 2.1) continue;
              const envelope = Math.exp(-(delta * delta) / (2 * bandWidth * bandWidth * 0.28));
              const fade = (1 - progress) * (1 - progress) * wave.strength;
              const energy = envelope * fade;
              drawX += (rdx / rDist) * energy * (isMobile ? 7.5 : 11);
              drawY += (rdy / rDist) * energy * (isMobile ? 7.5 : 11);
              if (energy > rippleBoost) rippleBoost = energy;
            }
          }

          const radius = 1.05 + crest * maxDotGain + pointerBoost * 2.15 + rippleBoost * 2.4;
          const colorBlend = Math.min(1, crest * 0.92 + pointerBoost * 0.95);
          const hueShift = baseX / width * 0.6 + rowHue;
          const alphaBase = palette.baseAlpha + (palette.peakAlpha - palette.baseAlpha) * crest;
          const alpha = Math.min(0.95, (alphaBase + pointerBoost * 0.42 + rippleBoost * 0.56) * fieldMask);
          if (alpha <= 0.015) continue;

          // Only the small ring of dots hit by a click needs a separate gold tint.
          if (rippleBoost > 0.02) {
            const tint = mixRgb(palette.base, sampleAccent(palette, hueShift), colorBlend);
            const [r, g, b] = mixRgb(tint, palette.ripple, Math.min(1, rippleBoost * 0.92));
            ctx.fillStyle = `rgb(${r},${g},${b})`;
          } else {
            ctx.fillStyle = colors(hueShift, colorBlend);
          }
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
      if (!workspace || nowMs - lastFrame >= (isMobile ? 1000 / 20 : 1000 / 30) - 1) {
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
      if (document.visibilityState === 'visible') {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (reducedMotion || isMobile || event.pointerType !== 'mouse') return;
      const rect = workspace ? null : host.getBoundingClientRect();
      const x = event.clientX - (rect?.left ?? 0);
      const y = event.clientY - (rect?.top ?? 0);
      if (!pointer.active) {
        pointer.x = x;
        pointer.y = y;
      }
      pointer.active = true;
      pointer.targetX = x;
      pointer.targetY = y;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleHostClick = (event: MouseEvent) => {
      if (reducedMotion) return;
      const target = event.target as HTMLElement;
      if (workspace && (!event.detail || target.closest('a,button,label,input,select,textarea,summary,dialog,[contenteditable],[role="dialog"]'))) return;
      if (target.closest('.admin-login-card, .admin-login-bar')) return;
      const rect = surface.getBoundingClientRect();
      const isClock = Boolean(target.closest('.admin-login-art'));
      const maxRipples = isMobile ? 2 : 4;
      if (ripples.length >= maxRipples) ripples.shift();
      ripples.push({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        bornAt: performance.now(),
        speed: isMobile ? 210 : 280,
        life: isMobile ? 1.5 : 1.9,
        strength: isClock ? 1.15 : 0.95,
      });
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (!reducedMotion) startTime = performance.now();
      syncRunning();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !reducedMotion) {
        syncRunning();
      } else {
        stopLoop();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      if (resize() && (reducedMotion || document.visibilityState !== 'visible')) {
        drawFrame(performance.now(), false);
      }
    });
    resizeObserver.observe(surface);

    const themeObserver = new MutationObserver(() => {
      const next = document.documentElement.classList.contains('dark') ? DARK_PALETTE : LIGHT_PALETTE;
      if (next === palette) return;
      palette = next;
      colors = dotWaveColors(palette.base, hue => sampleAccent(palette, hue));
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
  }, [hostRef, workspace]);

  return <canvas ref={canvasRef} className="admin-backdrop-dot-wave" aria-hidden="true" />;
}
