/* global __dirname */
const { existsSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join } = require('node:path');

const bundled = join(__dirname, 'runtime/canvaskit.js');
if (existsSync(bundled)) {
  module.exports = bundled;
} else {
  try {
    module.exports = require.resolve('canvaskit-wasm');
  } catch {
    // pnpm keeps CanvasKit under the package that depends on it.
    const skia = createRequire(require.resolve('@shopify/react-native-skia/package.json'));
    module.exports = skia.resolve('canvaskit-wasm');
  }
}
