/* global test, expect */
const fs = require('node:fs');
const { createRequire } = require('node:module');
const { isYoungLeaf, qualityTint } = require('../components/garden/skia-leaf-styles');

test('sprite alpha coverage matches the calibration used to compare session quality', async () => {
  const localRequire = createRequire(require.resolve('@shopify/react-native-skia/package.json'));
  const init = localRequire('canvaskit-wasm/bin/full/canvaskit.js');
  const wasmBinary = fs.readFileSync(localRequire.resolve('canvaskit-wasm/bin/full/canvaskit.wasm'));
  const ck = await init({ wasmBinary });
  const sources = [
    { file: 'skia-anime-leaf-poc.png', stem: [367, 930], tip: [1218, 106], expected: 0.278007 },
    { file: 'skia-anime-leaf-poc-b.png', stem: [490, 850], tip: [1135, 163], expected: 0.497001 },
    { file: 'skia-anime-leaf-poc-c.png', stem: [410, 887], tip: [1195, 118], expected: 0.242823 },
    { file: 'skia-anime-young-poc.png', stem: [522, 738], tip: [1014, 275], expected: 0.360392 },
  ];
  const averages = [];
  for (const source of sources) {
    const image = ck.MakeImageFromEncoded(fs.readFileSync(`assets/tree/${source.file}`));
    expect(image).not.toBeNull();
    const pixels = image.readPixels(0, 0, { width: image.width(), height: image.height(), colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB });
    let opaque = 0; const sum = [0, 0, 0];
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 200) {
      opaque++; for (let c = 0; c < 3; c++) sum[c] += pixels[i - 3 + c];
    }
    const axisSquared = (source.stem[0] - source.tip[0]) ** 2 + (source.stem[1] - source.tip[1]) ** 2;
    expect(opaque / axisSquared).toBeCloseTo(source.expected, 5);
    averages.push(sum.map((channel) => channel / opaque));
    image.delete();
  }
  const levels = [0, 0.25, 0.49, 0.5, 0.66, 0.67, 0.75, 1].map((quality) => {
    const tint = qualityTint('#287e9e', quality);
    const channels = [1, 3, 5].map((index) => parseInt(tint.slice(index, index + 2), 16) / 255);
    const variants = isYoungLeaf(quality) ? [3] : [0, 1, 2];
    return variants.map((variant) => averages[variant].reduce((sum, channel, index) => sum + channel * channels[index] * [0.2126, 0.7152, 0.0722][index], 0));
  });
  for (let i = 1; i < levels.length; i++) expect(Math.min(...levels[i - 1])).toBeGreaterThan(Math.max(...levels[i]));
});
