import { useEffect, useId, useMemo, useRef, useState } from 'react';

import type { TreeWindProps } from './TreeWind';
import { windFieldPixel } from './skia-tree-wind';

// Each map is sampled once for this viewport. The browser interpolates the
// two displacement strengths over the cached Skia drawing, including all
// petioles and their own leaf bases. No session layout runs on a wind frame.
function makeField(mode: 0 | 1, width: number, height: number, rootY: number, crownHeight: number) {
  const field = document.createElement('canvas');
  field.width = 64;
  field.height = 64;
  const ctx = field.getContext('2d');
  if (!ctx) return null;
  const data = ctx.createImageData(field.width, field.height);
  for (let row = 0; row < field.height; row++) {
    for (let col = 0; col < field.width; col++) {
      const [red, green] = windFieldPixel(mode, (col + 0.5) * width / field.width, (row + 0.5) * height / field.height, width, rootY, crownHeight);
      data.data.set([red, green, 128, 255], (row * field.width + col) * 4);
    }
  }
  ctx.putImageData(data, 0, 0);
  return field.toDataURL('image/png');
}

const keyTimes = '0;0.19;0.35;0.49;0.65;0.81;1';
const keySplines = Array(6).fill('0.42 0 0.35 1').join(';');

export default function TreeWind({ width, height, rootY, crownHeight, children }: TreeWindProps) {
  const id = 'garden-wind-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const frame = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const target = frame.current;
    if (!target || typeof window.matchMedia !== 'function' || !window.SVGAnimateElement || !window.CSS?.supports('filter', 'url(#wind)')) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;
    const update = () => setMoving(visible && !document.hidden && !preference.matches);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer?.observe(target);
    preference.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      observer?.disconnect();
      preference.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const maps = useMemo(() => moving ? [makeField(0, width, height, rootY, crownHeight), makeField(1, width, height, rootY, crownHeight)] : [], [width, height, rootY, crownHeight, moving]);
  const active = Boolean(maps[0] && maps[1]);
  const region = { x: 0, y: 0, width, height };
  // Small trees move proportionally less, and remain inside the scene margin.
  const unit = Math.min(1, crownHeight / 230);
  const values = (steps: number[]) => steps.map(step => (unit * step).toFixed(2)).join(';');

  return <div ref={frame} style={{ width, height, position: 'relative' }}>
    {active ? <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute', pointerEvents: 'none' }}>
      <defs><filter id={id} {...region} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage {...region} href={maps[0]!} preserveAspectRatio="none" result="bend" />
        <feDisplacementMap {...region} in="SourceGraphic" in2="bend" xChannelSelector="R" yChannelSelector="G" scale="0" result="bent">
          <animate attributeName="scale" dur="7.8s" repeatCount="indefinite" calcMode="spline" keyTimes={keyTimes} keySplines={keySplines} values={values([0, 15, 5, -7, 2, 0, 0])} />
        </feDisplacementMap>
        <feImage {...region} href={maps[1]!} preserveAspectRatio="none" result="flutter" />
        <feDisplacementMap {...region} in="bent" in2="flutter" xChannelSelector="R" yChannelSelector="G" scale="0">
          <animate attributeName="scale" dur="7.8s" repeatCount="indefinite" calcMode="spline" keyTimes={keyTimes} keySplines={keySplines} values={values([0, 2, 9, -3, -1, 0, 0])} />
        </feDisplacementMap>
      </filter></defs>
    </svg> : null}
    <div style={{ width, height, filter: active ? 'url(#' + id + ')' : undefined }}>{children}</div>
  </div>;
}
