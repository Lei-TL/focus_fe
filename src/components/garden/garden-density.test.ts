import type { TreeGroup } from '@/domain/monthly-tree-engine';

import { layoutFallbackGroups, mergeFallbackGroups } from './garden-density';

const group = (id: string, x: number, options: Partial<TreeGroup> = {}): TreeGroup => ({
  id, workItemId: id, kind: 'valid', placement: 'branch', count: 2,
  sessionIds: [id + '-1', id + '-2'], x, y: 100, ...options,
});

test('merges an entire chain of close groups once while keeping other placements and cancelled sessions separate', () => {
  const groups = mergeFallbackGroups([
    group('left', 100), group('right', 360), group('middle', 230),
    group('cancelled', 230, { kind: 'withered' }), group('waiting', 230, { placement: 'pending' }),
    group('far', 640),
  ]);
  expect(groups).toHaveLength(4);
  expect(groups[0].count).toBe(6);
  expect(groups[0].workItemId).toBeNull();
  expect([...groups[0].sessionIds].sort()).toEqual(['left-1', 'left-2', 'middle-1', 'middle-2', 'right-1', 'right-2']);
  expect(groups.slice(1).map(item => item.sessionIds)).toEqual([
    ['cancelled-1', 'cancelled-2'], ['waiting-1', 'waiting-2'], ['far-1', 'far-2'],
  ]);
});

test.each([240, 320, 390])('keeps fallback counts and hit targets disjoint and in frame at %i dp', width => {
  const groups = Array.from({ length: 24 }, (_, index) => group(String(index), 950, { y: 975 }));
  const labels = layoutFallbackGroups(groups, { minX: 30, minY: 15, side: 1000, width });
  expect(labels).toHaveLength(groups.length);
  for (const [i, label] of labels.entries()) {
    expect(label.group).toBe(groups[i]);
    expect(label.x - label.touchRadius).toBeGreaterThanOrEqual(30);
    expect(label.x + label.touchRadius).toBeLessThanOrEqual(1030);
    expect(label.y - label.touchRadius).toBeGreaterThanOrEqual(15);
    expect(label.y + label.touchRadius).toBeLessThanOrEqual(1015);
    expect(label.radius).toBeLessThan(label.touchRadius);
    expect(label.fontSize * Math.min(width, 300) / 1000).toBeGreaterThanOrEqual(12);
    for (const other of labels.slice(0, i)) {
      expect(Math.hypot(other.x - label.x, other.y - label.y)).toBeGreaterThanOrEqual(label.touchRadius + other.touchRadius - 1e-6);
    }
  }
});
