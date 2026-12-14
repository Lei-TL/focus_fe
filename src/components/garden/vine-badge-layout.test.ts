import { placeVineBadges } from './vine-badge-layout';
import { polygonsIntersect } from './vine-render-layout';

test('separates badges and keeps them away from markers within the fixed stage', () => {
  const placed = placeVineBadges([{ id: 'a', x: 80, y: 90 }, { id: 'b', x: 82, y: 90 }, { id: 'c', x: 82, y: 91 }], [{ x: 90, y: 80, radius: 7 }], 240, 400);
  expect(placed).toHaveLength(3);
  for (let i = 0; i < placed.length; i++) {
    expect(placed[i].x).toBeGreaterThanOrEqual(7);
    expect(placed[i].x).toBeLessThanOrEqual(233);
    expect(Math.hypot(placed[i].x - 90, placed[i].y - 80)).toBeGreaterThanOrEqual(14);
    for (let j = 0; j < i; j++) expect(Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y)).toBeGreaterThanOrEqual(14);
  }
  expect(placeVineBadges([{ id: 'a', x: 80, y: 90 }, { id: 'b', x: 82, y: 90 }, { id: 'c', x: 82, y: 91 }], [{ x: 90, y: 80, radius: 7 }], 240, 400)).toEqual(placed);
});

test('places badge outside another rendered leaf polygon and keeps the leader tied to its own leaf', () => {
  const polygon = [{ x: 88, y: 65 }, { x: 112, y: 65 }, { x: 112, y: 95 }, { x: 88, y: 95 }];
  const [badge] = placeVineBadges([{ id: 'a', x: 80, y: 80 }], [], 240, 400, [{ id: 'other', polygon }]);
  const rect = [{ x: badge.x - 7, y: badge.y - 7 }, { x: badge.x + 7, y: badge.y - 7 }, { x: badge.x + 7, y: badge.y + 7 }, { x: badge.x - 7, y: badge.y + 7 }];
  expect(polygonsIntersect(rect, polygon)).toBe(false);
  expect({ x: badge.anchorX, y: badge.anchorY }).toEqual({ x: 80, y: 80 });
});
