import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type { ComponentType } from 'react';
import type { ActiveGrowthCanvasProps } from './ActiveGrowthCanvas';

export function loadActiveGrowthCanvas(): Promise<ComponentType<ActiveGrowthCanvasProps>> {
  return LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => import('./ActiveGrowthCanvas')).then(module => module.default);
}
