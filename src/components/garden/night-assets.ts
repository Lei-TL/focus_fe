// One texture per painting. Window and desk meet at y=1212 in 1024×1536.
// In the 1254×1254 pot, the stake and stem meet the soil at (627,205).
// Clip the front from y=221, just above the inner rim at y=245.
export const nightAssets = {
  window: require('../../../assets/tree/night/window.png'),
  windowDay: require('../../../assets/tree/night/window-day.png'),
  pot: require('../../../assets/tree/night/pot.png'),
  leaves: require('../../../assets/tree/night/leaves.png'),
} as const;

// Absolute pixels in the 1254×1254 atlas. Pads retain the antialiased edges.
// Within a crop, the normalized attachment is ((baseX-x)/width, (baseY-y)/height).
const cyan = { x: 666, y: 790, width: 548, height: 303, baseX: 711, baseY: 959, tipX: 1194, tipY: 956 };
const azure = { x: 36, y: 752, width: 565, height: 374, baseX: 93, baseY: 959, tipX: 577, tipY: 945 };
const round = { x: 20, y: 83, width: 605, height: 544, baseX: 84, baseY: 371, tipX: 607, tipY: 367 };
const curled = { x: 642, y: 126, width: 592, height: 471, baseX: 706, baseY: 365, tipX: 1216, tipY: 363 };

// Keep the two mature silhouettes stable even if the task picker is reordered.
const curledFirst = new Set(['Design', 'Testing', 'CodeReview', 'Documentation']);

export function nightLeafSprite(quality: number | null, taskType: string | null, variant: number) {
  // The renderer tints unscored leaves independently of the quality ramp.
  if (quality === null || !Number.isFinite(quality)) return azure;
  if (quality < 0.35) return cyan;
  if (quality < 0.8) return azure;
  const offset = taskType && curledFirst.has(taskType) ? 1 : 0;
  return (offset + variant) % 2 === 0 ? round : curled;
}
