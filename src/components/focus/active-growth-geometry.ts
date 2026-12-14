import { buildVineGraph, type VineGraph, type VinePoint } from '../garden/vine-lsystem';

type Edge = VineGraph['axis'][number];
const clamp = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
const between = (a: VinePoint, b: VinePoint, t: number): VinePoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Split with de Casteljau: prefix end and attachment use identical cubic t. */
export function cubicPrefix(edge: Edge, value: number): Edge {
  const t = clamp(value);
  const a = between(edge.start, edge.control, t); const b = between(edge.control, edge.control2, t); const c = between(edge.control2, edge.end, t);
  const d = between(a, b, t); const e = between(b, c, t);
  return { ...edge, control: a, control2: d, end: between(d, e, t) };
}

/** All IDs here are local illustration symbols, never monthly TreeSessions. */
export function buildFocusGraph(sessionId: string): VineGraph {
  return buildVineGraph(4, JSON.stringify(['focus-visual-1', sessionId]), [
    { id: 'shoot-0', workItemId: 'visual-0', pending: false, leafIds: ['visual-leaf-0'] },
    { id: 'shoot-1', workItemId: 'visual-1', pending: false, leafIds: ['visual-leaf-1'] },
    { id: 'shoot-2', workItemId: 'visual-2', pending: false, leafIds: ['visual-leaf-2'] },
  ]);
}

export function focusGrowthFrame(graph: VineGraph, value: number) {
  const progress = clamp(value); const count = graph.axis.length;
  const axis = graph.axis.flatMap((edge, index) => {
    const amount = clamp(progress / 0.75 * count - index);
    return amount > 0 ? [cubicPrefix(edge, amount)] : [];
  });
  const shoots = graph.shoots.flatMap(shoot => {
    const index = graph.axis.findIndex(edge => edge.id === shoot.parentId);
    if (index < 0) return [];
    const start = 0.75 * (index + shoot.parentT) / count;
    const amount = clamp((progress - start) / (1 - start));
    return amount > 0 ? [{ ...shoot, ...cubicPrefix(shoot, amount), amount }] : [];
  });
  const leaves = graph.leaves.flatMap(leaf => {
    const shoot = shoots.find(item => item.id === leaf.parentId);
    if (!shoot || shoot.amount <= leaf.t) return [];
    return [{ ...leaf, opening: clamp((shoot.amount - leaf.t) / (1 - leaf.t)) }];
  });
  return { axis, shoots, leaves };
}
