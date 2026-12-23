import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SketchSceneName } from '../src/components/SketchIllustration';
import assets from '../src/data/assets.json';

const scenes: SketchSceneName[] = ['hero-studio', 'work-studio', 'notes-studio', 'about-studio', 'contact-studio'];

// Check the WebP container here. Browser tests handle decoded pixels.
function checkWebP({ src, width, height }: { src: string; width: number; height: number }) {
  expect(src).toMatch(/^\/assets\/.+\.webp$/);
  const file = readFileSync(`public${src}`);
  expect(file.toString('ascii', 0, 4), src).toBe('RIFF');
  expect(file.readUInt32LE(4) + 8, src).toBe(file.length);
  expect(file.toString('ascii', 8, 12), src).toBe('WEBP');

  const chunks = new Map<string, Buffer>();
  for (let offset = 12; offset < file.length;) {
    const id = file.toString('ascii', offset, offset + 4);
    const length = file.readUInt32LE(offset + 4);
    const end = offset + 8 + length;
    chunks.set(id, file.subarray(offset + 8, end));
    offset = end + length % 2; // RIFF pads odd-sized chunks to an even boundary.
    expect(offset, src).toBeLessThanOrEqual(file.length);
  }

  const extended = chunks.get('VP8X');
  if (extended) {
    expect(extended[0] & 0x10, src).toBe(0x10);
    expect([extended.readUIntLE(4, 3) + 1, extended.readUIntLE(7, 3) + 1], src).toEqual([width, height]);
  }

  const lossless = chunks.get('VP8L');
  if (lossless) {
    expect(lossless[0], src).toBe(0x2f);
    const bits = lossless.readUInt32LE(1);
    expect(bits >>> 28, src).toBe(1); // Alpha used, format version 0.
    expect([(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1], src).toEqual([width, height]);
  } else {
    expect(extended, src).toBeDefined();
    expect(chunks.get('ALPH')?.length, src).toBeGreaterThan(1);
    const frame = chunks.get('VP8 ');
    expect(frame?.toString('hex', 3, 6), src).toBe('9d012a');
    expect([frame!.readUInt16LE(6) & 0x3fff, frame!.readUInt16LE(8) & 0x3fff], src).toEqual([width, height]);
  }
}

describe('public illustrations', () => {
  it.each(scenes)('%s has matching transparent light and dark assets', scene => {
    const light = assets[`${scene}-light`];
    const dark = assets[`${scene}-dark`];
    expect(dark.src).not.toBe(light.src);
    expect([dark.width, dark.height]).toEqual([light.width, light.height]);

    checkWebP(light);
    checkWebP(dark);
  });
});
