// Presentation-only mappings for the Skia trial. They are not persisted tree
// rules and never read a work item's present-day type.
export const TREE_LEAF_TYPES = ['Analysis', 'Design', 'Coding', 'Testing', 'Debugging', 'CodeReview', 'Refactor', 'Documentation', 'Learning'] as const;
export type LeafMotif = (typeof TREE_LEAF_TYPES)[number] | 'none';

export function isYoungLeaf(quality: number): boolean { return quality < 2 / 3; }

export function typeMotifColor(kind: 'valid' | 'withered', quality: number | null): string {
  if (kind === 'withered') return '#f3d7b3';
  return quality !== null && isYoungLeaf(quality) ? '#15516f' : '#d2f2ff';
}

export function getTypeLeafStyle(taskType: string | null | undefined): { aspect: number; crossAspect: number; motif: LeafMotif; neutral: boolean } {
  const index = TREE_LEAF_TYPES.findIndex((type) => type === taskType);
  if (index < 0) return { aspect: 1, crossAspect: 1, motif: 'none', neutral: true };
  const aspect = [0.78, 0.77, 0.98, 0.94, 1, 1.06, 1.07, 1.38, 1.36][index];
  const motif: LeafMotif = TREE_LEAF_TYPES[index];
  return { aspect, crossAspect: 1 / aspect, motif, neutral: false };
}

export function getLeafShape(taskType: string | null | undefined, quality: number | null) {
  const style = getTypeLeafStyle(taskType);
  if (quality === null || !Number.isFinite(quality)) return style;
  const maturity = 1 + 0.15 * Math.max(0, Math.min(1, quality));
  const aspect = style.aspect * maturity;
  return { ...style, aspect, crossAspect: 1 / aspect };
}

type OutlinePoint = { x: number; y: number };
const OUTLINE_STEPS = 64;
const TARGET_OUTLINE_AREA = Math.PI * 1.2 * 0.82;

// Exact Green's-theorem area of the closed quadratic path emitted below.
export function smoothOutlineArea(points: OutlinePoint[]): number {
  const midpoint = (a: OutlinePoint, b: OutlinePoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  let twiceArea = 0;
  for (let index = 0; index < points.length; index++) {
    const previous = points[(index + points.length - 1) % points.length];
    const control = points[index]; const next = points[(index + 1) % points.length];
    const start = midpoint(previous, control); const end = midpoint(control, next);
    const ax = start.x - 2 * control.x + end.x; const ay = start.y - 2 * control.y + end.y;
    const bx = 2 * (control.x - start.x); const by = 2 * (control.y - start.y);
    twiceArea += (bx * ay - ax * by) / 3 + start.x * ay - start.y * ax + start.x * by - start.y * bx;
  }
  return Math.abs(twiceArea) / 2;
}

function unitOutline(taskType: string | null): OutlinePoint[] {
  const points = Array.from({ length: OUTLINE_STEPS }, (_, index) => {
    const angle = 2 * Math.PI * index / OUTLINE_STEPS;
    const x = Math.cos(angle); const y = Math.sin(angle);
    const profile: Record<(typeof TREE_LEAF_TYPES)[number], number> = {
      Analysis: 1 + 0.1 * x,
      Design: 1 - 0.22 * x + 0.1 * Math.cos(2 * angle),
      Coding: 1 - 0.16 * x * x,
      Testing: 1 + 0.07 * Math.cos(4 * angle),
      Debugging: 1 + 0.055 * Math.cos(6 * angle),
      CodeReview: 1 + 0.23 * x,
      Refactor: 1 + 0.15 * Math.sin(3 * angle),
      Documentation: 1 + 0.22 * (1 - x * x) - 0.06 * Math.cos(2 * angle),
      Learning: 1 - 0.18 * x + 0.1 * Math.sin(2 * angle),
    };
    const width = taskType && Object.prototype.hasOwnProperty.call(profile, taskType)
      ? profile[taskType as keyof typeof profile] : 1;
    // A rounded shoulder broadens before the middle and narrows into the
    // tip. Using abs(x) here used to put a sharp corner on either side.
    const span = Math.max(0, 1 - x * x);
    const shoulder = (1 - 0.23 * x) * span ** 0.34;
    const bow = -0.24 * span * (0.64 + 0.55 * x);
    return { x: 1.36 * x, y: 0.67 * y * width * shoulder + bow };
  });
  const area = smoothOutlineArea(points);
  const factor = Math.sqrt(TARGET_OUTLINE_AREA / area);
  return points.map((point) => ({ x: point.x * factor, y: point.y * factor }));
}

const OUTLINES = new Map<string | null, OutlinePoint[]>([...TREE_LEAF_TYPES, null].map((type) => [type, unitOutline(type)]));

export function leafOutlinePoints(taskType: string | null | undefined, quality: number | null, radius: number): OutlinePoint[] {
  const style = getLeafShape(taskType, quality);
  const unit = OUTLINES.get(style.neutral ? null : taskType ?? null)!;
  // Young leaves are rounder; this reciprocal scaling keeps the area and
  // the type-specific silhouette while the quality controls the size.
  const maturity = quality !== null && Number.isFinite(quality) ? 0.8 + 0.2 * Math.max(0, Math.min(1, quality)) : 1;
  return unit.map((point) => ({ x: point.x * radius * style.aspect * maturity, y: point.y * radius * style.crossAspect / maturity }));
}

export function smoothOutlinePath(points: OutlinePoint[]): string {
  const midpoint = (a: OutlinePoint, b: OutlinePoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const first = midpoint(points[points.length - 1], points[0]);
  return `M ${first.x} ${first.y} ${points.map((point, index) => {
    const next = midpoint(point, points[(index + 1) % points.length]);
    return `Q ${point.x} ${point.y} ${next.x} ${next.y}`;
  }).join(' ')} Z`;
}

export function leafOutlinePath(taskType: string | null | undefined, quality: number | null, radius: number): string {
  return smoothOutlinePath(leafOutlinePoints(taskType, quality, radius));
}

export function getScoredSessionTypes<T extends { items: readonly { sessions: readonly { id: string; taskType: string | null }[] }[] }>(snapshot: T): Map<string, string | null> {
  return new Map(snapshot.items.flatMap((item) => item.sessions.map((session) => [session.id, session.taskType] as const)));
}

export function getScoredSessionQualities<T extends { items: readonly { sessions: readonly { id: string; qualityScore: number | null }[] }[] }>(snapshot: T): Map<string, number | null> {
  return new Map(snapshot.items.flatMap((item) => item.sessions.map((session) => [session.id, session.qualityScore] as const)));
}

export function qualityTint(color: string, quality: number): string {
  return tintWithWhite(color, quality, 0.86, 0.70);
}

/** POC-only: improve young leaf contrast without changing SVG v1 colors. */
export function vineQualityTint(color: string, quality: number): string {
  return tintWithWhite(color, quality, 0.65, 0.49);
}

function tintWithWhite(color: string, quality: number, base: number, range: number): string {
  const raw = color.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return color;
  const q = Math.max(0, Math.min(1, quality));
  const white = base - range * q;
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(raw.slice(i, i + 2), 16) * (1 - white) + 255 * white).toString(16).padStart(2, '0')).join('')}`;
}

// Coordinates are local to a leaf (axis horizontal); these are veins, not
// extra leaves or session markers. The same paths drive the small legend.
export function typeMotifPath(motif: LeafMotif, radius: number, simplified = false): string {
  const r = radius;
  if (motif === 'none') return '';
  const spine = `M ${-0.58*r} 0 Q 0 ${-0.06*r} ${0.58*r} 0 `;
  if (simplified) {
    const details: Record<Exclude<LeafMotif, 'none'>, string> = {
      Analysis: `M ${-0.26*r} 0 L 0 ${-0.25*r} M 0 0 L ${0.27*r} ${0.24*r}`,
      Design: `M ${-0.32*r} 0 Q 0 ${-0.38*r} ${0.32*r} 0`,
      Coding: `M ${-0.25*r} 0 Q ${-0.08*r} ${-0.06*r} ${0.02*r} ${-0.24*r} M ${0.02*r} 0 Q ${0.16*r} ${0.05*r} ${0.28*r} ${0.22*r}`,
      Testing: `M ${-0.2*r} ${-0.22*r} L ${-0.04*r} ${0.2*r} M ${0.12*r} ${-0.22*r} L ${0.28*r} ${0.2*r}`,
      Debugging: `M ${-0.28*r} 0 Q ${-0.1*r} ${-0.05*r} ${-0.02*r} ${-0.25*r} M ${0.08*r} 0 Q ${0.23*r} ${0.07*r} ${0.32*r} ${0.23*r}`,
      CodeReview: `M ${-0.4*r} ${-0.08*r} Q 0 ${-0.32*r} ${0.4*r} ${-0.08*r} M ${-0.32*r} ${0.1*r} Q 0 ${0.28*r} ${0.34*r} ${0.1*r}`,
      Refactor: `M ${-0.3*r} 0 Q ${-0.15*r} ${-0.04*r} ${-0.02*r} ${-0.22*r} M ${0.02*r} 0 Q ${0.2*r} ${-0.04*r} ${0.34*r} ${-0.2*r}`,
      Documentation: `M ${-0.3*r} ${-0.2*r} L ${0.3*r} ${-0.2*r} M ${-0.3*r} ${0.2*r} L ${0.3*r} ${0.2*r}`,
      Learning: `M 0 ${0.2*r} L ${0.06*r} ${-0.26*r} M 0 0 L ${-0.25*r} ${-0.2*r} M 0 0 L ${0.27*r} ${-0.2*r}`,
    };
    return spine + details[motif];
  }
  const details: Record<Exclude<LeafMotif, 'none'>, string> = {
    Analysis: `M ${-0.28*r} 0 L ${-0.06*r} ${-0.29*r} M 0 0 L ${0.22*r} ${-0.27*r} M ${-0.18*r} 0 L ${0.04*r} ${0.26*r} M ${0.1*r} 0 L ${0.32*r} ${0.23*r}`,
    Design: `M ${-0.35*r} ${-0.06*r} Q ${-0.15*r} ${-0.4*r} ${0.08*r} ${-0.08*r} Q ${0.25*r} ${0.25*r} ${0.42*r} ${-0.05*r}`,
    Coding: `M ${-0.3*r} 0 Q ${-0.17*r} ${-0.08*r} ${-0.08*r} ${-0.27*r} M ${0.02*r} 0 Q ${0.17*r} ${-0.08*r} ${0.27*r} ${-0.25*r} M ${-0.18*r} 0 Q 0 ${0.08*r} ${0.08*r} ${0.24*r}`,
    Testing: `M ${-0.34*r} ${-0.22*r} L ${-0.16*r} ${0.18*r} M ${-0.03*r} ${-0.26*r} L ${0.15*r} ${0.18*r} M ${0.27*r} ${-0.2*r} L ${0.4*r} ${0.13*r}`,
    Debugging: `M ${-0.35*r} 0 Q ${-0.18*r} ${-0.04*r} ${-0.09*r} ${-0.27*r} M ${0.02*r} 0 Q ${0.17*r} ${0.08*r} ${0.3*r} ${0.25*r} M ${-0.16*r} 0 Q 0 ${0.1*r} ${0.08*r} ${0.22*r}`,
    CodeReview: `M ${-0.42*r} ${-0.08*r} Q 0 ${-0.38*r} ${0.42*r} ${-0.08*r} M ${-0.38*r} ${0.09*r} Q 0 ${0.33*r} ${0.38*r} ${0.09*r}`,
    Refactor: `M ${-0.35*r} 0 Q ${-0.2*r} ${-0.08*r} ${-0.07*r} ${-0.28*r} M ${0.03*r} 0 Q ${0.2*r} ${-0.08*r} ${0.34*r} ${-0.24*r} M ${-0.2*r} 0 Q 0 ${0.08*r} ${0.14*r} ${0.23*r}`,
    Documentation: `M ${-0.31*r} ${-0.22*r} L ${0.34*r} ${-0.22*r} M ${-0.37*r} ${0.2*r} L ${0.28*r} ${0.2*r}`,
    Learning: `M ${-0.05*r} ${0.22*r} Q ${-0.02*r} ${-0.08*r} ${0.06*r} ${-0.28*r} M ${0.02*r} ${-0.08*r} Q ${-0.22*r} ${-0.3*r} ${-0.32*r} ${-0.17*r} M ${0.02*r} ${-0.08*r} Q ${0.22*r} ${-0.34*r} ${0.34*r} ${-0.2*r}`,
  };
  return spine + details[motif];
}
