import React, { useEffect, useState, type ComponentType } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '@/theme/tokens';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

import type { SkiaTreePreviewProps } from './SkiaTreePreview';

class PreviewBoundary extends React.Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <>
      {this.props.fallback ?? <Text style={{ color: colors.text }} accessibilityRole="alert">Không thể vẽ hình cây leo.</Text>}
      <Text style={{ color: colors.text }} accessibilityRole="alert">Không thể vẽ hình cây leo; đang dùng cây hiện tại.</Text>
    </>;
  }
}

export default function SkiaTreePreview(props: SkiaTreePreviewProps) {
  const [component, setComponent] = useState<ComponentType<SkiaTreePreviewProps> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    // CanvasKit must be ready before importing any Skia Canvas components.
    void LoadSkiaWeb({ locateFile: (file: string) => `/${file}` })
      .then(() => import('./SkiaTreeCanvas'))
      .then(({ default: canvas }) => { if (active) setComponent(() => canvas); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  if (failed) return <>
    {props.fallback ?? <Text style={{ color: colors.text }} accessibilityRole="alert">Không tải được hình cây leo.</Text>}
    <Text style={{ color: colors.text }} accessibilityRole="alert">Không tải được hình cây leo; đang dùng cây hiện tại.</Text>
  </>;
  if (!component) return <View accessibilityLabel="Đang tải hình cây leo" style={{ height: 400, alignItems: 'center', justifyContent: 'center', gap: 8 }}><ActivityIndicator color={colors.primary} /><Text style={{ color: colors.muted }}>Đang chuẩn bị hình cây…</Text></View>;
  const Canvas = component;
  return <PreviewBoundary fallback={props.fallback}><Canvas {...props} /></PreviewBoundary>;
}
