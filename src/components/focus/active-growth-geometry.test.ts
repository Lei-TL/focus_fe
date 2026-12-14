import { buildFocusGraph, cubicPrefix, focusGrowthFrame } from './active-growth-geometry';
import { vinePoint } from '../garden/vine-lsystem';

test('keeps the illustration graph stable across progress and distinct between sessions', () => {
  const graph = buildFocusGraph('session-a');
  expect(buildFocusGraph('session-a')).toEqual(graph);
  expect(buildFocusGraph('session-b').axis).not.toEqual(graph.axis);
  for (const progress of [0, 0.25, 0.5, 0.75, 1]) focusGrowthFrame(graph, progress);
  expect(buildFocusGraph('session-a')).toEqual(graph);
});

test('cubic prefix reaches the exact geometry parameter used by branch and leaf anchors', () => {
  const graph = buildFocusGraph('session-a');
  for (const shoot of graph.shoots) {
    const edge = graph.axis.find(item => item.id === shoot.parentId)!;
    const end = cubicPrefix(edge, shoot.parentT).end;
    expect(end.x).toBeCloseTo(shoot.start.x, 8); expect(end.y).toBeCloseTo(shoot.start.y, 8);
  }
  for (const leaf of graph.leaves) {
    const shoot = graph.shoots.find(item => item.id === leaf.parentId)!;
    const end = cubicPrefix(shoot, leaf.t).end;
    expect(end.x).toBeCloseTo(leaf.anchor.x, 8); expect(end.y).toBeCloseTo(leaf.anchor.y, 8);
  }
});

test('does not start a branch before its exact anchor or reveal leaves before their stem', () => {
  const graph = buildFocusGraph('session-a');
  for (const shoot of graph.shoots) {
    const index = graph.axis.findIndex(item => item.id === shoot.parentId);
    const at = 0.75 * (index + shoot.parentT) / graph.axis.length;
    expect(focusGrowthFrame(graph, at - 1e-6).shoots.find(item => item.id === shoot.id)?.amount ?? 0).toBe(0);
    expect(focusGrowthFrame(graph, at + 1e-6).shoots.find(item => item.id === shoot.id)?.amount).toBeGreaterThan(0);
    const leaf = graph.leaves.find(item => item.parentId === shoot.id)!;
    const leafAt = at + leaf.t * (1 - at);
    expect(focusGrowthFrame(graph, leafAt - 1e-6).leaves.some(item => item.id === leaf.id)).toBe(false);
    expect(focusGrowthFrame(graph, leafAt + 1e-6).leaves.some(item => item.id === leaf.id)).toBe(true);
  }
});

test('clamps invalid and overtime progress without manufacturing session data', () => {
  const graph = buildFocusGraph('session-a');
  expect(focusGrowthFrame(graph, NaN)).toEqual(focusGrowthFrame(graph, 0));
  expect(focusGrowthFrame(graph, -1)).toEqual(focusGrowthFrame(graph, 0));
  expect(focusGrowthFrame(graph, 5)).toEqual(focusGrowthFrame(graph, 1));
  expect(focusGrowthFrame(graph, 0).axis).toHaveLength(0);
  expect(focusGrowthFrame(graph, 1).leaves).toHaveLength(graph.leaves.length);
  expect(vinePoint(graph.axis[0], 1)).toEqual(graph.axis[0].end);
});
