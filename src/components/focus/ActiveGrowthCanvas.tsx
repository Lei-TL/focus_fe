import React, { useMemo } from 'react';
import { Canvas, DashPathEffect, Group, Oval, Path } from '@shopify/react-native-skia';
import { buildFocusGraph, focusGrowthFrame } from './active-growth-geometry';
import type { VineGraph } from '../garden/vine-lsystem';

export type ActiveGrowthCanvasProps = { sessionId: string; progress: number };
const path = (edge: VineGraph['axis'][number]) => `M ${edge.start.x} ${edge.start.y} C ${edge.control.x} ${edge.control.y} ${edge.control2.x} ${edge.control2.y} ${edge.end.x} ${edge.end.y}`;

/** A local time illustration; it does not create a scored or persisted leaf. */
export default function ActiveGrowthCanvas({ sessionId, progress }: ActiveGrowthCanvasProps) {
  const graph = useMemo(() => buildFocusGraph(sessionId), [sessionId]);
  const frame = useMemo(() => focusGrowthFrame(graph, progress), [graph, progress]);
  const tip = frame.axis.at(-1)?.end ?? graph.axis[0].start;
  const size = 28 + 27 * Math.min(1, Math.max(0, progress));
  return <Canvas style={{ width: 176, height: 150 }}>
    <Group transform={[{ translateX: 29.5 }, { translateY: -11 }, { scale: 0.3 }]}>
      <Oval x={90} y={506} width={210} height={16} color="#173F55" opacity={0.35} />
      {frame.axis.map(edge => <Path key={edge.id} path={path(edge)} style="stroke" strokeWidth={7} strokeCap="round" strokeJoin="round" color="#A87A5A" />)}
      {frame.shoots.map(edge => <Path key={edge.id} path={path(edge)} style="stroke" strokeWidth={4} strokeCap="round" color="#A87A5A" />)}
      {frame.leaves.map(leaf => {
        const shoot = graph.shoots.find(edge => edge.id === leaf.parentId)!;
        const side = shoot.end.x > shoot.start.x ? 1 : -1;
        const size = 28 * leaf.opening;
        const { x, y } = leaf.anchor;
        return <Path key={leaf.id} path={`M ${x} ${y} Q ${x + side * size * 0.6} ${y - size * 1.3} ${x + side * size * 1.8} ${y - size} Q ${x + side * size * 1.2} ${y + size * 0.3} ${x} ${y} Z`} color="#72B9D5" />;
      })}
      <Group transform={[{ translateX: tip.x }, { translateY: tip.y }, { scale: size / 50 }]}>
        <Path path="M0 0 Q-17 -33 42 -48 Q49 -3 0 0Z" color="#76F4FF"
          strokeWidth={4} style="stroke" strokeCap="round">
          <DashPathEffect intervals={[6, 7]} />
        </Path>
      </Group>
      <Path path="M 145 478 Q 195 490 245 478 L 236 514 Q 195 523 154 514 Z" color="#8F674E" />
      <Path path="M 144 475 Q 195 486 246 475 L 246 484 Q 195 495 144 484 Z" color="#B78B6A" />
    </Group>
  </Canvas>;
}
