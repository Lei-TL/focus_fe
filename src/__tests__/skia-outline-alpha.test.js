/* global test, expect */
const fs = require('node:fs');
const { createRequire } = require('node:module');
const { leafOutlinePath, smoothOutlineArea, leafOutlinePoints, TREE_LEAF_TYPES } = require('../components/garden/skia-leaf-styles');

test('nine actual filled outlines retain equal area and ordered quality at the young threshold', async () => {
  const localRequire = createRequire(require.resolve('@shopify/react-native-skia/package.json'));
  const init = localRequire('canvaskit-wasm/bin/full/canvaskit.js');
  const ck = await init({ wasmBinary: fs.readFileSync(localRequire.resolve('canvaskit-wasm/bin/full/canvaskit.wasm')) });
  const byQuality = [];
  for (const quality of [2 / 3 - 0.01, 2 / 3 + 0.01]) {
    // Keep every outline fully inside the raster; clipping a long leaf
    // otherwise makes equal vector areas look different in the pixel test.
    const radius = (46 + 34 * quality) * 0.78 * 4;
    const areas = [];
    for (const type of TREE_LEAF_TYPES) {
      const surface = ck.MakeSurface(1500, 1500); const canvas = surface.getCanvas(); canvas.clear(ck.Color(0, 0, 0, 0));
      canvas.translate(750, 750);
      const path = ck.Path.MakeFromSVGString(leafOutlinePath(type, quality, radius));
      const paint = new ck.Paint(); paint.setColor(ck.Color(40, 120, 160, 1)); paint.setAntiAlias(true);
      canvas.drawPath(path, paint); surface.flush();
      const pixels = canvas.readPixels(0, 0, { width: 1500, height: 1500, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB });
      let area = 0; for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 127) area++;
      areas.push(area);
      expect(smoothOutlineArea(leafOutlinePoints(type, quality, radius))).toBeGreaterThan(0);
      path.delete(); paint.delete(); surface.delete();
    }
    expect(Math.max(...areas) / Math.min(...areas)).toBeLessThan(1.01);
    byQuality.push(areas);
  }
  expect(Math.min(...byQuality[1])).toBeGreaterThan(Math.max(...byQuality[0]));
}, 30000);
