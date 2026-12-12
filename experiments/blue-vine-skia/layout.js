// eslint-disable-next-line import/no-unresolved -- serve.cjs transpiles the original TypeScript grammar in memory.
import { buildVineGraph, gardenVineHeight, vineHash, vinePoint } from './grammar.js';

const types = ['Coding', 'Debugging', 'CodeReview', 'Testing'];
const point = (x, y) => ({ x, y });
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// Synthetic work items for the five snapshots. Stagger extra sessions
// across both sides, even when exactly half of the shoots carry two.
function sampleGroups(stage) {
  const count = [0, 1, 3, 6, 8, 10][stage];
  const extra = [0, 1, 1, 1, 4, 8][stage];
  return Array.from({ length: count }, (_, rank) => {
    const id = 'branch-' + rank;
    const paired = extra * 2 === count ? rank % 4 >= 2
      : Math.floor((rank + 1) * extra / count) > Math.floor(rank * extra / count);
    const leafIds = paired ? [id + '-bud', id + '-leaf'] : [id + '-leaf'];
    return { id, workItemId: id, pending: false, leafIds };
  });
}

function projectStem(graph, stage, height, stake) {
  const root = graph.axis[0].start;
  const rise = stage === 1 ? 35 : stage === 2 ? 81 : height - 20 - 5 * stage;
  const project = p => {
    const x = p.x - root.x;
    const y = (p.y - root.y) * rise / gardenVineHeight(stage);
    if (!stake) return point(x * (stage === 1 ? 0.24 : 0.29), y);
    // Project the grammar's steering guide around a slender bamboo support.
    const wrap = -12 * Math.sin(y / 16) - stake.x * Math.cos(y / 16);
    return point(stake.x + wrap + 0.17 * (x + 0.16 * y), y);
  };
  const axis = graph.axis.map(edge => ({
    id: edge.id, start: project(edge.start), end: project(edge.end),
    control: project(edge.control), control2: project(edge.control2),
  }));
  if (stage === 2) {
    // Decorative continuation of the free leader before it finds a support.
    const start = axis.at(-1).end;
    const at = (dx, dy) => point(start.x + dx, start.y + dy);
    const end = at(5, -27);
    axis.push(
      { id: 'curl', start, control: at(3, -9), control2: at(19, -26), end },
      { id: 'coil', start: end, control: at(-8, -28), control2: at(-4, -8), end: at(2, -16) },
    );
  }
  // Wrapping alters the control handles. Share their tangent across joins.
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], b = axis[i];
    const dx = (b.control.x - a.control2.x) / 2;
    const dy = (b.control.y - a.control2.y) / 2;
    a.control2 = point(a.end.x - dx, a.end.y - dy);
    b.control = point(b.start.x + dx, b.start.y + dy);
  }
  return axis;
}

// The blade is widest near its shoulder. Move a crowded petiole slightly
// outward or upward without changing its node, score or size.
function bladePose(leaves, base, side, dx, dy, tilt, length, width) {
  const room = 109 - length;
  let best;
  for (const [out, up] of [[0, 0], [12, 3], [0, 10], [20, -7], [-6, 8]]) {
    const anchor = point(clamp(base.x + side * (dx + out), -room, room),
      Math.min(base.y - dy - up, -length * 0.56 - 11));
    const drop = Math.min(tilt, Math.asin(clamp((-anchor.y - 13) / length, 0, 1)));
    const angle = side === 1 ? drop : Math.PI - drop;
    const x = anchor.x + length * 0.38 * Math.cos(angle);
    const y = anchor.y + length * 0.38 * Math.sin(angle);
    let clearance = 1;
    for (const other of leaves) {
      const ox = other.anchor.x + other.length * 0.38 * Math.cos(other.angle);
      const oy = other.anchor.y + other.length * 0.38 * Math.sin(other.angle);
      clearance = Math.min(clearance, Math.hypot(x - ox, y - oy) / ((width + other.width) * 0.65));
    }
    if (!best || clearance > best.clearance) best = { anchor, angle, clearance };
    if (clearance === 1) break;
  }
  return best;
}

export function layout(stage, seed = 'dec-2026') {
  if (!Number.isInteger(stage) || stage < 1 || stage > 5) throw new RangeError('Stage must be 1–5');
  const height = [0, 52, 108, 182, 270, 330][stage];
  const stake = stage < 3 ? null : { x: 6, top: -height };
  const groups = sampleGroups(stage);
  const graph = buildVineGraph(stage, seed, groups, { gardenLayout: true });
  const axis = projectStem(graph, stage, height, stake);
  const slots = graph.shoots.map(edge =>
    graph.axis.findIndex(item => item.id === edge.parentId) + edge.parentT);
  const shoots = [];
  const leaves = [];

  for (const [rank, edge] of graph.shoots.entries()) {
    const random = key => vineHash(`${seed}:${edge.id}:${key}`);
    const side = Math.sign(edge.end.x - edge.start.x);
    const crown = stage >= 3 && rank === groups.length - 1;
    // Stretch shoot spacing through the final node so the free end carries
    // the pale growing pair instead of a bare segment above the last leaf.
    const progress = stake ? (slots[rank] - slots[0]) / (slots.at(-1) - slots[0]) : 0;
    const slot = stake ? axis.length * (0.11 + 0.89 * progress) : slots[rank];
    const parent = axis[Math.min(axis.length - 1, Math.floor(slot))];
    const parentT = crown ? 1 : slot % 1;
    const start = vinePoint(parent, parentT);
    const reach = stage === 1 ? 0 : (edge.end.x - edge.start.x) * (0.2 + 0.31 * random('reach'));
    const rise = stage === 1 ? 5 : (edge.start.y - edge.end.y) * 0.34;
    const shoot = {
      ...edge, parentId: parent.id, parentT, start, end: point(start.x + reach, start.y - rise),
      control: point(start.x + reach * 0.22, start.y - rise * 0.64),
      control2: point(start.x + reach * 0.62, start.y - rise * 0.91),
    };
    shoots.push(shoot);
    const cluster = graph.leaves.filter(item => item.parentId === edge.id);
    for (const [index, leaf] of cluster.entries()) {
      const small = index === 0 && cluster.length === 2;
      const direction = stage === 1 && small ? -side : side;
      // End the shoot at its outermost node, retaining relative positions.
      const t = leaf.t / cluster.at(-1).t;
      const base = vinePoint(shoot, t);
      const tip = crown && !small;
      const quality = stage === 1 || tip ? 0.12 + 0.19 * random(leaf.id)
        : small ? 0.1 + 0.31 * random('young')
        : rank === 0 ? 0.32 + 0.46 * random('quality') : 0.31 + 0.68 * random('credit:qualityScore');
      const type = types[Math.floor(random('kind') * types.length) % types.length];
      const length = stage === 1 ? 24 + 4 * quality
        : (18 + quality * 50) * [0, 1, 0.65, 0.72, 0.91, 1][stage] * (small ? 0.68 : 1);
      const width = length * (0.43 + quality * 0.38);
      const hanging = rank % 3 === 2 && rank < groups.length - 2;
      let tilt = 0.12 + 0.31 * random('angle') + 0.25 * quality + (hanging ? 0.58 : 0);
      let dx = 8 + random('reach') * 7;
      let dy = 7 + random('rise') * 9 + (rank === 0 ? 4 : 0);
      if (stage === 1) {
        dx = 6;
        dy = 12;
        tilt = 0.22;
      } else if (tip) {
        dx = 5;
        dy = height + base.y - length * 0.72 - 3;
        tilt = -0.74;
      } else if (small && crown) {
        dx = 16;
        dy = -3;
        tilt = 0.31;
      } else if (small) {
        dx = 2 + random('face') * 4;
        dy = 20 + stage * 2 + random('rotation') * 7;
        tilt = random('dir') - 0.1;
      }
      const { anchor, angle } = bladePose(tip ? [] : leaves, base, direction, dx, dy, tilt, length, width);
      const control = point(base.x + (anchor.x - base.x) * 0.3, anchor.y + (tip ? 5 : -4));
      leaves.push({ id: leaf.id, parentId: edge.id, t, base, control, anchor, angle, length, width, quality, type });
    }
  }
  return { stage, height, stake, axis, shoots, leaves };
}
