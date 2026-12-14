import React, { useEffect, useState, type ComponentType } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '@/theme/tokens';

import type { MonthlyTreeGeometry } from '@/domain/monthly-tree-engine';
import type { VineIdentity } from './vine-tree-scene';
import { loadNativeCanvas } from './native-skia-loader';

export type SkiaTreePreviewProps = { geometry: MonthlyTreeGeometry; identity: VineIdentity; color: string; sessionTypes?: ReadonlyMap<string, string | null>; sessionQualities?: ReadonlyMap<string, number | null>; groupedLeaves?: boolean; fallback?: React.ReactNode };

class NativePreviewBoundary extends React.Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <>{this.props.fallback}<Text style={{ color: colors.text }} accessibilityRole="alert">Không thể vẽ cây leo.{this.props.fallback ? ' Đang hiển thị hình thay thế.' : ''}</Text></> : this.props.children;
  }
}

export default function SkiaTreePreview(props: SkiaTreePreviewProps) {
  const [canvas, setCanvas] = useState<ComponentType<SkiaTreePreviewProps> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void loadNativeCanvas()
      .then(component => { if (active) setCanvas(() => component); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  if (failed) return <>{props.fallback}<Text style={{ color: colors.text }} accessibilityRole="alert">Không tải được cây leo.{props.fallback ? ' Đang hiển thị hình thay thế.' : ''}</Text></>;
  if (!canvas) return <View accessibilityLabel="Đang tải hình cây leo" style={{ height: 400, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  const Canvas = canvas;
  return <NativePreviewBoundary fallback={props.fallback}><Canvas {...props} /></NativePreviewBoundary>;
}
