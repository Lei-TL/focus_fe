/* global __dirname */
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { existsSync, readFileSync } = require('node:fs');
const { stripTypeScriptTypes } = require('node:module');
const { join } = require('node:path');
const { before, test } = require('node:test');

// Exercise the same real grammar as serve.cjs without opening a port.
let layout, vinePoint;
before(async () => {
  const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  const grammarFile = ['../../src/components/garden/vine-lsystem.ts', 'vine-lsystem.ts']
    .map(name => join(__dirname, name)).find(existsSync);
  const grammar = url(stripTypeScriptTypes(readFileSync(grammarFile, 'utf8')));
  const source = readFileSync(join(__dirname, 'layout.js'), 'utf8');
  ({ vinePoint } = await import(grammar));
  ({ layout } = await import(url(source.replace('./grammar.js', grammar))));
});

test('five distinct growth stages are repeatable and keep their geometry attached', () => {
  let previous = 0;
  for (const stage of [1, 2, 3, 4, 5]) {
    const scene = layout(stage);
    assert.deepEqual(scene, layout(stage));
    assert.notDeepEqual(scene, layout(stage, 'another-month'));
    const { height, stake, axis, shoots, leaves } = scene;
    assert.ok(height > previous);
    previous = height;
    assert.equal(Boolean(stake), stage >= 3);
    assert.equal(new Set(leaves.map(leaf => leaf.id)).size, [2, 4, 7, 12, 18][stage - 1]);
    assert.deepEqual(axis[0].start, { x: 0, y: 0 });
    for (let i = 1; i < axis.length; i++) {
      const a = axis[i - 1], b = axis[i];
      assert.deepEqual(a.end, b.start);
      for (const k of ['x', 'y']) {
        assert.ok(Math.abs(2 * a.end[k] - a.control2[k] - b.control[k]) < 1e-8, 'smooth joint');
      }
    }
    for (const shoot of shoots) {
      const parent = axis.find(item => item.id === shoot.parentId);
      assert.deepEqual(shoot.start, vinePoint(parent, shoot.parentT));
    }
    for (const leaf of leaves) {
      const parent = shoots.find(item => item.id === leaf.parentId);
      assert.deepEqual(leaf.base, vinePoint(parent, leaf.t));
    }
    if (stake) assert.deepEqual(shoots.at(-1).start, axis.at(-1).end);
  }
});

test('blades stay inside the display and clear of the soil across seeds', () => {
  for (let i = 0; i < 40; i++) {
    for (const stage of [1, 2, 3, 4, 5]) {
      const { leaves } = layout(stage, 'month-' + i);
      for (const { anchor, angle, length, width, quality, type } of leaves) {
        assert.ok(quality >= 0 && quality <= 1);
        assert.ok(['Coding', 'Debugging', 'CodeReview', 'Testing'].includes(type));
        assert.ok(length > width && width > 0);
        // Check the major axis and broad shoulders of each rotated blade.
        for (const [along, across] of [[0, 0], [1, 0], [0.3, -0.5], [0.3, 0.5]]) {
          const x = anchor.x + along * length * Math.cos(angle) - across * width * Math.sin(angle);
          const y = anchor.y + along * length * Math.sin(angle) + across * width * Math.cos(angle);
          assert.ok(Math.abs(x) <= 116 && y >= -339 && y < 0, `stage ${stage}, point (${x}, ${y})`);
        }
      }
    }
  }
});
