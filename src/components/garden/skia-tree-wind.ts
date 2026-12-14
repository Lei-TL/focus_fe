// Red/green are the two signed displacement channels. Mid-grey is at rest.
export function windFieldPixel(mode: 0 | 1, x: number, y: number, width: number, rootY: number, crownHeight: number): [number, number] {
  const h = Math.max(0, Math.min(1, ((rootY - y) / Math.max(1, crownHeight) - 0.09) / 0.91));
  const across = x / Math.max(1, width);
  const bend = h * h;
  const phase = across * 4.8 + h * 2.2;
  const horizontal = mode === 0 ? bend * (0.80 + 0.12 * Math.sin(phase)) : bend * 0.58 * Math.cos(phase);
  const vertical = mode === 0 ? bend * 0.17 * Math.sin(phase) : bend * 0.24 * Math.sin(phase + 1.1);
  return [Math.round(127.5 + horizontal * 127), Math.round(127.5 + vertical * 127)];
}
