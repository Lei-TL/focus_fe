import React, { useEffect, useState, type ComponentType } from 'react';
import { loadActiveGrowthCanvas } from './active-growth-loader';
import type { ActiveGrowthCanvasProps } from './ActiveGrowthCanvas';

type Props = ActiveGrowthCanvasProps & { fallback: React.ReactNode };
class GrowthBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function ActiveGrowthTree({ sessionId, progress, fallback }: Props) {
  const [component, setComponent] = useState<ComponentType<ActiveGrowthCanvasProps> | null>(null);
  useEffect(() => {
    let active = true;
    void loadActiveGrowthCanvas().then(canvas => { if (active) setComponent(() => canvas); }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!component) return <>{fallback}</>;
  const Canvas = component;
  return <GrowthBoundary fallback={fallback}><Canvas sessionId={sessionId} progress={progress} /></GrowthBoundary>;
}
