import { createContext } from 'react';

// Kept outside the Skia import boundary so web can load CanvasKit lazily.
// Only the presentation changes on a clock tick, never the monthly snapshot.
type NightSceneOptions =
  | { sceneMode: 'garden'; sceneHeight: number; windEnabled: boolean }
  | { sceneMode: 'focus'; sceneHeight: number; progress: number; windEnabled: boolean };

export const NightSceneContext = createContext<NightSceneOptions | null>(null);
