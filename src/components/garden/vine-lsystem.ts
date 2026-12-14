/** Experimental presentation grammar. This is not the persisted tree rules version. */
export const VINE_GRAMMAR = 'vine-poc-1';
export type VinePoint = { x: number; y: number };
export type VineGroup = { id: string; workItemId: string; pending: boolean; leafIds: string[] };
type Edge = { id: string; start: VinePoint; control: VinePoint; control2: VinePoint; end: VinePoint };
export function vinePoint(edge: Edge, t: number): VinePoint {
  const u = 1 - t;
  return { x: u ** 3 * edge.start.x + 3 * u * u * t * edge.control.x + 3 * u * t * t * edge.control2.x + t ** 3 * edge.end.x, y: u ** 3 * edge.start.y + 3 * u * u * t * edge.control.y + 3 * u * t * t * edge.control2.y + t ** 3 * edge.end.y };
}
export type VineGraph = {
  axis: Edge[];
  shoots: (Edge & { parentId: string; parentT: number; workItemId: string; pending: boolean })[];
  leaves: { id: string; parentId: string; t: number; anchor: VinePoint }[];
};

export const vineHash = (text: string) => {
  let value = 2166136261;
  for (const c of text) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return (value >>> 0) / 4294967295;
};

type Symbol =
  | { kind: 'A'; index: number }
  | { kind: 'F'; index: number }
  | { kind: 'B'; index: number; group: VineGroup }
  | { kind: '[' | ']' }
  | { kind: 'shoot'; index: number; group: VineGroup }
  | { kind: 'leaf'; id: string; parentId: string; t: number };

const gardenHeights = [0, 52, 100, 186, 268, 333];
const gardenGuide = [
  [0, -8], [26, -3], [39, -4], [52, 0], [100, 22], [139, 7],
  [186, 24], [227, 15], [268, 23], [305, 42], [333, 52],
] as const;
export const gardenVineHeight = (level: number) => gardenHeights[Math.max(1, Math.min(5, level))];

function gardenAxisX(distance: number, drift: number) {
  const next = gardenGuide.findIndex(([y], index) => index > 0 && distance <= y);
  const [y0, x0] = gardenGuide[next - 1];
  const [y1, x1] = gardenGuide[next];
  const t = (distance - y0) / (y1 - y0);
  const smooth = t * t * (3 - 2 * t);
  return 195 + x0 + (x1 - x0) * smooth + drift * Math.sin(distance / 83);
}

/** A(i) -> F(i)[B(i)]A(i+1); B -> shoot [leaf]...; [] save/restore turtle state. */
export function buildVineGraph(level: number, identityKey: string, groups: VineGroup[], options?: { gardenLayout?: boolean }): VineGraph {
  const depth = Math.max(1, Math.min(5, level));
  const count = 2 ** (depth - 1);
  const garden = options?.gardenLayout === true;
  const height = garden ? gardenVineHeight(depth) : [0, 62, 185, 285, 315, 345][depth];
  const seed = JSON.stringify([identityKey, VINE_GRAMMAR]);
  const firstSide = vineHash(`${seed}:first-shoot`) < 0.5 ? -1 : 1;
  const slots = groups.map((group, rank) => {
    const progress = garden ? (groups.length === 1 ? 0.82 : 0.16 + 0.68 * rank / (groups.length - 1)) : vineHash(`${seed}:${group.id}:slot`);
    const position = Math.min(count - 0.001, progress * count);
    return { group, index: Math.floor(position), anchor: position % 1, side: rank % 2 === 0 ? firstSide : -firstSide };
  });
  let symbols: Symbol[] = [{ kind: 'A', index: 0 }];
  for (let pass = 0; pass <= count; pass++) {
    symbols = symbols.flatMap((symbol): Symbol[] => {
      if (symbol.kind === 'A') {
        if (symbol.index >= count) return [];
        return [ { kind: 'F', index: symbol.index }, ...slots.filter(slot => slot.index === symbol.index).flatMap(slot => [ { kind: '[' as const }, { kind: 'B' as const, index: symbol.index, group: slot.group }, { kind: ']' as const } ]), { kind: 'A', index: symbol.index + 1 } ];
      }
      if (symbol.kind === 'B') {
        const ids = [...symbol.group.leafIds].sort();
        return [{ kind: 'shoot', index: symbol.index, group: symbol.group }, ...ids.flatMap((id, i): Symbol[] => [{ kind: '[' }, { kind: 'leaf', id, parentId: symbol.group.id, t: (i + 1) / (ids.length + 1) }, { kind: ']' }])];
      }
      return [symbol];
    });
  }
  // Each forward symbol samples the same upright growth guide in the Garden.
  // The focus timer keeps its own steering field and scale.
  const phase = (vineHash(seed) - 0.5) * 0.16;
  let strength = 0.70;
  let headings: number[] = [];
  let step = 0;
  // Scale the steering field if this seed would leave the trellis.
  for (let attempt = 0; !garden && attempt < 12; attempt++) {
    headings = Array.from({ length: count }, (_, index) => {
    const t = (index + 0.5) / count;
    const bend = strength * Math.cos(Math.PI * t);
    return -Math.PI / 2 + bend + phase;
    });
    step = height / headings.reduce((sum, angle) => sum - Math.sin(angle), 0);
    let x = 195; let max = 0;
    for (const heading of headings) { x += step * Math.cos(heading); max = Math.max(max, Math.abs(x - 195)); }
    if (max <= 77) break;
    strength *= 0.88;
  }
  if (garden) {
    const drift = (vineHash(`${seed}:garden`) - 0.5) * 7;
    const rise = height / count;
    headings = Array.from({ length: count }, (_, i) =>
      Math.atan2(-rise, gardenAxisX(rise * (i + 1), drift) - gardenAxisX(rise * i, drift)));
  }
  const graph: VineGraph = { axis: [], shoots: [], leaves: [] };
  let position: VinePoint = { x: garden ? gardenAxisX(0, 0) : 195, y: 480 };
  // First turtle traversal records F vertices. Shared derivatives at vertices
  // produce C1 cubic edges while retaining the exact turtle topology.
  const nodes: VinePoint[] = [position];
  for (const symbol of symbols) if (symbol.kind === 'F') {
    const angle = headings[symbol.index];
    const length = garden ? (height / count) / -Math.sin(angle) : step;
    position = { x: position.x + length * Math.cos(angle), y: position.y + length * Math.sin(angle) };
    nodes.push(position);
  }
  const tangent = nodes.map((point, i) => {
    const prev = nodes[Math.max(0, i - 1)]; const next = nodes[Math.min(nodes.length - 1, i + 1)];
    const divisor = i === 0 || i === nodes.length - 1 ? 1 : 2;
    const limit = 3 * Math.min(point.x - 109, 281 - point.x);
    // Give the one-segment seedling its small S curve, even before the
    // rewrite adds a second forward step to sample the bend.
    const dx = garden && i === 0 ? -14 : garden && count === 1 ? -11 : (next.x - prev.x) / divisor;
    return { x: Math.max(-limit, Math.min(limit, dx)), y: (next.y - prev.y) / divisor };
  });
  for (let i = 0; i < count; i++) graph.axis.push({ id: `axis:${i}`, start: nodes[i], end: nodes[i + 1], control: { x: nodes[i].x + tangent[i].x / 3, y: nodes[i].y + tangent[i].y / 3 }, control2: { x: nodes[i + 1].x - tangent[i + 1].x / 3, y: nodes[i + 1].y - tangent[i + 1].y / 3 } });
  position = nodes[0];
  let currentShoot: VineGraph['shoots'][number] | undefined;
  const stack: { position: VinePoint; shoot: typeof currentShoot }[] = [];
  for (const symbol of symbols) {
    if (symbol.kind === '[') stack.push({ position, shoot: currentShoot });
    else if (symbol.kind === ']') { const saved = stack.pop(); if (saved) { position = saved.position; currentShoot = saved.shoot; } }
    else if (symbol.kind === 'F') {
      position = graph.axis[symbol.index].end;
    } else if (symbol.kind === 'shoot') {
      const parent = graph.axis[symbol.index]; const group = symbol.group;
      const slot = slots.find(item => item.group.id === group.id)!;
      const parentT = garden ? Math.max(0.08, Math.min(0.92, slot.anchor)) : 0.2 + 0.6 * vineHash(`${seed}:${group.id}:anchor`);
      const start = vinePoint(parent, parentT);
      const side = garden ? slot.side : vineHash(`${seed}:${group.id}:side`) < 0.5 ? -1 : 1;
      const reach = garden ? [0, groups.length > 2 ? 25 : 11, 27, 47, 55, 59][depth] * (0.85 + 0.3 * vineHash(group.id))
        : depth === 1 ? 25 : group.pending ? 66 : 60 + vineHash(group.id) * 35;
      const rise = garden ? reach * (0.45 + vineHash(`${group.id}:bend`) * 0.48) : group.pending ? 25 : 34 + vineHash(`${group.id}:bend`) * 28;
      const end = { x: Math.max(42, Math.min(348, start.x + side * reach)), y: Math.max(105, start.y - rise) };
      const control = { x: start.x + (end.x - start.x) * 0.35, y: start.y - Math.abs(end.y - start.y) * 0.8 };
      const control1 = { x: start.x + (control.x - start.x) * 2 / 3, y: start.y + (control.y - start.y) * 2 / 3 };
      const control2 = { x: end.x + (control.x - end.x) * 2 / 3, y: end.y + (control.y - end.y) * 2 / 3 };
      currentShoot = { id: group.id, workItemId: group.workItemId, pending: group.pending, parentId: parent.id, parentT, start, control: control1, control2, end };
      graph.shoots.push(currentShoot); position = end;
    } else if (symbol.kind === 'leaf' && currentShoot) {
      graph.leaves.push({ id: symbol.id, parentId: symbol.parentId, t: symbol.t, anchor: vinePoint(currentShoot, symbol.t) });
    }
  }
  return graph;
}
