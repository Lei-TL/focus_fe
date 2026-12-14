/* global test, expect */
const { createHash } = require('node:crypto');
const { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createRequire } = require('node:module');

test('install, start, web and web export each prepare the matching CanvasKit file', () => {
  const packageFile = require.resolve('@shopify/react-native-skia/package.json');
  const packageRequire = createRequire(packageFile);
  const source = packageRequire.resolve('canvaskit-wasm/bin/full/canvaskit.wasm');
  const project = require('../../package.json');
  const temp = mkdtempSync(path.join(os.tmpdir(), 'focus-skia-setup-'));
  try {
    const packageDir = path.join(temp, 'node_modules', '@shopify');
    mkdirSync(packageDir, { recursive: true });
    symlinkSync(path.dirname(packageFile), path.join(packageDir, 'react-native-skia'), 'junction');
    const binDir = path.join(temp, 'node_modules', '.bin');
    mkdirSync(binDir, { recursive: true });
    const fakeExpo = path.join(binDir, process.platform === 'win32' ? 'expo.cmd' : 'expo');
    writeFileSync(fakeExpo, process.platform === 'win32' ? '@exit /b 0\r\n' : '#!/bin/sh\nexit 0\n');
    if (process.platform !== 'win32') chmodSync(fakeExpo, 0o755);
    writeFileSync(path.join(temp, 'package.json'), JSON.stringify({ private: true, scripts: {
      postinstall: project.scripts.postinstall,
      start: project.scripts.start,
      web: project.scripts.web,
      'export:web': project.scripts['export:web'],
      'setup:skia-web': project.scripts['setup:skia-web'],
    } }));
    const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const digest = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
    const destination = path.join(temp, 'public', 'canvaskit.wasm');
    for (const script of ['postinstall', 'start', 'web', 'export:web']) {
      const run = spawnSync(command, ['run', script], { cwd: temp, encoding: 'utf8', shell: process.platform === 'win32', env: { ...process.env, npm_config_cache: path.join(temp, 'npm-cache') } });
      expect({ script, code: run.status, output: run.stderr }).toEqual({ script, code: 0, output: '' });
      expect(digest(destination)).toBe(digest(source));
      unlinkSync(destination);
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
