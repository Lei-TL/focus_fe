import type { ComponentType } from 'react';
import type { ActiveGrowthCanvasProps } from './ActiveGrowthCanvas';

export function loadActiveGrowthCanvas(): Promise<ComponentType<ActiveGrowthCanvasProps>> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return Promise.resolve().then(() => (require('./ActiveGrowthCanvas') as typeof import('./ActiveGrowthCanvas')).default);
}
