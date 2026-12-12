// All coordinates are relative to the soil. The caller owns the canvas and blade art.
export function paintVine(ck, canvas, scene, seconds, wind, drawBlade) {
  // An affine bend preserves every cubic attachment, including those inside an edge.
  const breeze = wind * (0.72 * Math.sin(1.45 * seconds) + 0.28 * Math.sin(2.47 * seconds + 1.1));
  const slope = breeze * (scene.stake ? 2.2 : 3.4) / scene.height;
  const bend = ({ x, y }) => ({ x: x - slope * y, y });
  const leaves = scene.leaves.map(leaf => {
    if (!wind) return leaf;
    const base = bend(leaf.base);
    const phase = leaf.anchor.x * 0.072 + leaf.anchor.y * 0.047;
    const ripple = Math.sin(2.95 * seconds + phase);
    const turn = breeze * 0.075 + wind * ripple * 0.065;
    const rotate = (point, radians) => {
      const dx = point.x - leaf.base.x;
      const dy = point.y - leaf.base.y;
      return {
        x: base.x + dx * Math.cos(radians) - dy * Math.sin(radians),
        y: base.y + dx * Math.sin(radians) + dy * Math.cos(radians),
      };
    };
    return {
      ...leaf, base,
      control: rotate(leaf.control, turn * 0.55),
      anchor: rotate(leaf.anchor, turn),
      angle: leaf.angle + turn + wind * 0.035 * Math.sin(4.8 * seconds + phase),
    };
  });

  const paint = new ck.Paint();
  const path = new ck.PathBuilder();
  paint.setAntiAlias(true);
  paint.setStrokeCap(ck.StrokeCap.Round);
  function ink(color, width = 0) {
    paint.setColorInt(color);
    paint.setStyle(width ? ck.PaintStyle.Stroke : ck.PaintStyle.Fill);
    if (width) paint.setStrokeWidth(width);
    return paint;
  }
  function draw(color, width = 0) {
    const shape = path.detach();
    try {
      canvas.drawPath(shape, ink(color, width));
    } finally {
      shape.delete();
    }
  }
  function polygon(points, color) {
    path.addPolygon(points, true);
    draw(color);
  }
  function stake({ x, top }) {
    // Warm bamboo, shaded along the right facet. A brighter ridge catches the window light.
    polygon([x - 4.7, 1, x - 3.6, top, x + 3.6, top, x + 4.7, 1], 0xff884426);
    polygon([x - 4, 1, x - 3.4, top, x + 1, top, x + 2, 1], 0xffc37b42);
    polygon([x - 3.6, 1, x - 3.4, top, x - 1.3, top, x - 2.7, 1], 0xfff8b765);
    polygon([x + 3.2, 1, x + 2.9, top, x + 3.6, top, x + 4.7, 1], 0xffed9e52);
    polygon([x - 3.6, top, x - 0.6, top - 1.6, x + 3.6, top, x + 3, top + 1.6, x - 2.2, top + 1], 0xffffebad);
    for (let y = top + 11; y < -14; y += 62) {
      const r = 4.4 + (1 - y / top);
      path.moveTo(x - r, y).quadTo(x, y + 3, x + r, y + 0.7);
      draw(0xc97c4027, 1.45);
      path.moveTo(x - r, y - 0.9).quadTo(x, y + 2, x + r, y - 0.3);
      draw(0xfff9be73, 0.95);
      polygon([x + 0.6, y + 2, x - 0.6, Math.min(0, y + 29), x - 0.3, y + 2], 0x59763c23);
      polygon([x - 2, y + 4, x - 1.6, Math.min(0, y + 57), x - 0.9, Math.min(0, y + 18)], 0x72ffe29c);
    }
    polygon([x - 4.7, 1, x - 4.6, -16, x + 4.6, -7, x + 4.7, 1], 0x5a512726);
  }

  // Offset along the local normal to taper continuously even around the curled tip.
  function stem(edges, rootRadius, tipRadius, main) {
    const samples = [];
    for (const { start, control, control2, end } of edges) {
      const steps = main ? 20 : 10;
      for (let i = samples.length ? 1 : 0; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        const at = k => u ** 3 * start[k] + 3 * u * u * t * control[k]
          + 3 * u * t * t * control2[k] + t ** 3 * end[k];
        samples.push(bend({ x: at('x'), y: at('y') }));
      }
    }
    if (!samples.length) return;
    const last = samples.length - 1;
    const sections = samples.map(({ x, y }, i) => {
      const a = samples[Math.max(i - 1, 0)], b = samples[Math.min(i + 1, last)];
      const dx = b.x - a.x, dy = b.y - a.y;
      const radius = tipRadius + (rootRadius - tipRadius) * (1 - i / last) ** 1.5;
      const factor = radius / (Math.hypot(dx, dy) || 1);
      return { x, y, nx: dy * factor, ny: -dx * factor };
    });
    function stripe(left, right, color) {
      const points = [];
      for (const s of sections) points.push(s.x + left * s.nx, s.y + left * s.ny);
      for (let i = last; i >= 0; i--) {
        const s = sections[i];
        points.push(s.x + right * s.nx, s.y + right * s.ny);
      }
      polygon(points, color);
    }
    stripe(1, -1, main ? 0xff432d2a : 0xff243849);
    stripe(0.84, -0.33, main ? 0xffa65b33 : 0xff586659);
    stripe(0.74, 0.32, main ? 0xfff3ae61 : 0xffc6b681);
  }

  try {
    canvas.drawOval([-10, -1.6, 11, 2.4], ink(0x63411e16));
    if (scene.stake) stake(scene.stake);
    for (const shoot of scene.shoots) stem([shoot], 1.45, 0.69, false);
    stem(scene.axis, 1.65 + scene.stage * 0.3, scene.stage === 2 ? 0.42 : 0.83, true);
    for (const { base, control, anchor } of leaves) {
      path.moveTo(base.x, base.y).quadTo(control.x, control.y, anchor.x, anchor.y);
    }
    if (leaves.length) draw(0xff254656, 1.48);
    for (const { base, control, anchor } of leaves) {
      path.moveTo(base.x, base.y - 0.34).quadTo(control.x, control.y - 0.34, anchor.x, anchor.y);
    }
    if (leaves.length) draw(0xff92ac91, 0.48);
  } finally {
    path.delete();
    paint.delete();
  }
  for (const leaf of leaves) drawBlade(canvas, leaf);
}
