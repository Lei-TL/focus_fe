import { polygonsIntersect, type VinePoint } from './vine-render-layout';
export type BadgeAnchor = { id: string; x: number; y: number };
type Obstacle = { x: number; y: number; radius: number };
type Badge = BadgeAnchor & { anchorX: number; anchorY: number };

/** Pixel-space labels; sorted IDs make the bounded search repeatable. */
export function placeVineBadges(anchors: BadgeAnchor[], obstacles: Obstacle[], width: number, height: number, silhouettes: { id: string; polygon: VinePoint[] }[] = []): Badge[] {
  const placed: Badge[] = [];
  for (const anchor of [...anchors].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    let best: { x: number; y: number; score: number } | null = null;
    for (const radius of [12, 18, 24, 30, 36, 44, 56]) for (let i = 0; i < 16; i++) {
      const angle = -Math.PI / 4 + i * Math.PI / 8;
      const x = Math.max(7, Math.min(width - 7, anchor.x + Math.cos(angle) * radius));
      const y = Math.max(7, Math.min(height - 7, anchor.y + Math.sin(angle) * radius));
      const obstaclePenalty = obstacles.reduce((sum, o) => sum + Math.max(0, o.radius + 7 - Math.hypot(x - o.x, y - o.y)) ** 2, 0);
      const badgePenalty = placed.reduce((sum, other) => sum + Math.max(0, 14 - Math.hypot(x - other.x, y - other.y)) ** 2, 0);
      const rect = [{ x: x - 7.5, y: y - 7.5 }, { x: x + 7.5, y: y - 7.5 }, { x: x + 7.5, y: y + 7.5 }, { x: x - 7.5, y: y + 7.5 }];
      const leafPenalty = silhouettes.reduce((sum, shape) => sum + (polygonsIntersect(rect, shape.polygon) ? 1 : 0), 0);
      const intersects = (a: VinePoint, b: VinePoint, c: VinePoint, d: VinePoint) => {
        const side = (p: VinePoint, q: VinePoint, r: VinePoint) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
        return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
      };
      const crossed = placed.reduce((sum, other) => sum + (intersects(anchor, { x, y }, { x: other.anchorX, y: other.anchorY }, other) ? 1 : 0), 0);
      const score = (obstaclePenalty + badgePenalty + leafPenalty * 100 + crossed * 10) * 10000 + Math.hypot(x - anchor.x, y - anchor.y);
      if (!best || score < best.score) best = { x, y, score };
    }
    placed.push({ id: anchor.id, x: best!.x, y: best!.y, anchorX: anchor.x, anchorY: anchor.y });
  }
  return placed;
}
