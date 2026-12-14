import type { ComponentType } from 'react';
import type { SkiaTreePreviewProps } from './SkiaTreePreview';

export function loadNativeCanvas(): Promise<ComponentType<SkiaTreePreviewProps>> {
  // Metro resolves this literal only when the opt-in preview mounts.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return Promise.resolve().then(() => (require('./SkiaTreeCanvas') as typeof import('./SkiaTreeCanvas')).default);
}
