export type Rgb = readonly [number, number, number];

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

// Share a small color ramp between dots. Position, radius and opacity stay continuous.
const HUES = 48;
const TINTS = 32;

export function dotWaveColors(base: Rgb, accent: (hue: number) => Rgb) {
  const colors = Array.from({ length: HUES + 1 }, (_, h) => {
    const tone = accent(h / HUES);
    return Array.from({ length: TINTS + 1 }, (_, t) => {
      const [r, g, b] = mixRgb(base, tone, t / TINTS);
      return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
    });
  });

  return (phase: number, tint: number) => {
    const hue = Math.round((phase - Math.floor(phase)) * HUES);
    return colors[hue][Math.round(tint * TINTS)];
  };
}
