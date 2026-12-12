/* global __dirname */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { paintVine } = require('./paint.js');
const bundled = join(__dirname, 'runtime/canvaskit.js');
const init = require(existsSync(bundled) ? bundled : require.resolve('canvaskit-wasm', {
  paths: [__dirname, join(__dirname, '../../.codex_tmp/skia-web')],
}));

const point = (x, y) => ({ x, y });
const scene = {
  stage: 3, height: 182, stake: { x: -16, top: -180 },
  axis: [{
    start: point(0, 0), control: point(0, -40), control2: point(0, -140), end: point(0, -180),
  }],
  shoots: [{
    start: point(0, -90), control: point(8, -110), control2: point(32, -130), end: point(40, -150),
  }],
  leaves: [
    { id: 'mid', base: point(20, -120), control: point(35, -120), anchor: point(41, -110), angle: 0.25 },
    { id: 'tip', base: point(40, -150), control: point(43, -166), anchor: point(48, -168), angle: -0.5 },
  ],
};

test('Skia keeps the stake fixed and petioles attached during animation and reduced motion', async t => {
  const ck = await init();
  const width = 180, height = 388;
  const surface = ck.MakeSurface(width, height);
  t.after(() => surface.delete());
  const canvas = surface.getCanvas();
  canvas.translate(48, 376);
  canvas.scale(2, 2);
  function frame(seconds, wind, input = scene) {
    canvas.clear(ck.TRANSPARENT);
    const leaves = [];
    paintVine(ck, canvas, input, seconds, wind, (target, leaf) => {
      assert.equal(target, canvas);
      leaves.push(leaf);
    });
    const pixels = canvas.readPixels(0, 0, {
      width, height, alphaType: ck.AlphaType.Unpremul,
      colorType: ck.ColorType.RGBA_8888, colorSpace: ck.ColorSpace.SRGB,
    });
    const pixel = ({ x, y }) => {
      const index = 4 * (Math.floor(376 + 2 * y) * width + Math.floor(48 + 2 * x));
      return pixels.slice(index, index + 4);
    };
    for (const { base, anchor } of leaves) {
      assert.ok(pixel(base)[3] > 0, 'petiole joins shoot');
      assert.ok(pixel(anchor)[3] > 0, 'blade is seated on petiole');
    }
    assert.ok(pixel(point(0, -1))[3] > 0, 'stem reaches soil');
    return { leaves, pixels, stake: pixel(point(-16, -80)) };
  }
  const snapshot = structuredClone(scene);
  const still = frame(0, 0);
  assert.deepEqual(still.leaves, scene.leaves);
  assert.deepEqual(frame(23, 0), still);
  assert.ok(still.stake[3] > 0);
  assert.equal(frame(0, 0, { ...scene, stake: null }).stake[3], 0);
  const moving = frame(1, 1);
  assert.deepEqual(moving.stake, still.stake);
  assert.notDeepEqual(moving.pixels, still.pixels);
  assert.notEqual(moving.leaves[0].angle, still.leaves[0].angle);
  assert.notDeepEqual(frame(3, 1).leaves, moving.leaves);
  assert.deepEqual(frame(1, 1), moving);
  assert.deepEqual(scene, snapshot);
});
