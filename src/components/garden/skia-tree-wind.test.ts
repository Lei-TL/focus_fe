import { windFieldPixel } from './skia-tree-wind';

test('anchors the whole root collar and ground in both displacement fields', () => {
  for (const mode of [0, 1] as const) {
    for (const x of [0, 130, 260]) {
      expect(windFieldPixel(mode, x, 302, 260, 320, 260)).toEqual([128, 128]);
      expect(windFieldPixel(mode, x, 331, 260, 320, 260)).toEqual([128, 128]);
    }
  }
});

test('leaves at opposite edges respond differently and the crown bends more than the trunk', () => {
  const upper = windFieldPixel(0, 80, 55, 260, 320, 260);
  const lower = windFieldPixel(0, 80, 250, 260, 320, 260);
  expect(Math.abs(upper[0] - 128)).toBeGreaterThan(Math.abs(lower[0] - 128) * 4);
  expect(windFieldPixel(1, 20, 70, 260, 320, 260)).not.toEqual(windFieldPixel(1, 235, 70, 260, 320, 260));
});
