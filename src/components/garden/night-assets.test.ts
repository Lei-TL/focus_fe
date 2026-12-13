import { workItemTypeOptions } from '@/services/work-item-options';
import { nightAssets, nightLeafSprite } from './night-assets';

test('loadsNightLayers with transparent cutouts and visible attachment points', async () => {
  // Jest replaces require('*.png') with a stub. Decode the actual files with the
  // same CanvasKit dependency as Skia so a moved vein or opaque atlas fails here.
  const { readFileSync } = jest.requireActual('node:fs');
  const { createRequire } = jest.requireActual('node:module');
  const { resolve } = jest.requireActual('node:path');
  const projectRequire = createRequire(resolve('package.json'));
  const localRequire = createRequire(projectRequire.resolve('@shopify/react-native-skia/package.json'));
  const init = localRequire('canvaskit-wasm/bin/full/canvaskit.js');
  const wasmBinary = readFileSync(localRequire.resolve('canvaskit-wasm/bin/full/canvaskit.wasm'));
  const ck = await init({ wasmBinary });
  for (const name of ['window', 'pot', 'leaves'] as const) {
    expect(nightAssets[name]).toBeDefined();
    const image = ck.MakeImageFromEncoded(readFileSync(`assets/tree/night/${name}.png`));
    expect(image).not.toBeNull();
    try {
      const width = image.width();
      const height = image.height();
      expect([width, height]).toEqual(name === 'window' ? [1024, 1536] : [1254, 1254]);
      const pixels = image.readPixels(0, 0, {
        width, height, colorType: ck.ColorType.RGBA_8888,
        alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB,
      });
      const alpha = (x: number, y: number) => pixels[(y * width + x) * 4 + 3];
      if (name === 'window') {
        expect(alpha(512, 100)).toBe(255); // sky
        expect(alpha(512, 1350)).toBe(255); // desk
      } else if (name === 'pot') {
        expect(alpha(0, 0)).toBe(0);
        expect(alpha(627, 205)).toBeGreaterThan(200); // soil beneath stake and stem
        expect(alpha(627, 245)).toBeGreaterThan(200); // front rim
      } else {
        for (const sprite of [
          nightLeafSprite(0, null, 0), nightLeafSprite(0.35, null, 0),
          nightLeafSprite(1, 'Coding', 0), nightLeafSprite(1, 'Coding', 1),
        ]) {
          const { x, y, width: w, height: h, baseX, baseY, tipX, tipY } = sprite;
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + w).toBeLessThanOrEqual(width);
          expect(y + h).toBeLessThanOrEqual(height);
          expect(alpha(x, y)).toBe(0);
          for (const value of [(baseX - x) / w, (baseY - y) / h, (tipX - x) / w, (tipY - y) / h]) {
            expect(value).toBeGreaterThan(0);
            expect(value).toBeLessThan(1);
          }
          expect(alpha(baseX, baseY)).toBeGreaterThan(200);
          expect(alpha(tipX, tipY)).toBeGreaterThan(200);
        }
      }
    } finally {
      image.delete();
    }
  }
});

test('uses the light cyan, azure and deep blue quadrants at the stored quality boundaries', () => {
  const mature = new Set<number>();
  for (const { value: taskType } of workItemTypeOptions) {
    const young = nightLeafSprite(0.349, taskType, 0);
    const opening = nightLeafSprite(0.35, taskType, 0);
    expect(young.x).toBeGreaterThan(627);
    expect(young.y).toBeGreaterThan(627);
    expect(opening.x).toBeLessThan(627);
    expect(opening.y).toBeGreaterThan(627);
    expect(nightLeafSprite(0.799, taskType, 1)).toEqual(opening);
    const open = nightLeafSprite(0.8, taskType, 0);
    expect(open.y).toBeLessThan(627);
    expect(nightLeafSprite(1, taskType, 1).x).not.toBe(open.x);
    mature.add(open.x);
  }
  expect(mature.size).toBe(2);
});

test('does not mistake a missing quality for a genuine zero', () => {
  expect(nightLeafSprite(null, null, 0)).not.toEqual(nightLeafSprite(0, null, 0));
  expect(nightLeafSprite(NaN, 'future-type', 0)).toEqual(nightLeafSprite(null, null, 0));
});
