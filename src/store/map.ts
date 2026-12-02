import { create } from 'zustand';
import type { MapLabel, MapViewProps } from '../components/MapView';
import type { Category, Item, Mark } from '../types';

/**
 * The single map instance is shared by every screen.
 * Screens describe what the map should show by writing to this store.
 */
export interface MapConfig {
  active: Category[];
  marks: Record<string, Mark>;
  labels: MapLabel[];
  focus: MapViewProps['focus'];
  onPick?: (hits: Item[]) => void;
  tooltip?: (item: Item) => string | null;
  hover: boolean;
}

const EMPTY: MapConfig = { active: [], marks: {}, labels: [], focus: null, hover: true };

export const useMapConfig = create<MapConfig & { configure: (c: Partial<MapConfig>) => void }>()((set) => ({
  ...EMPTY,
  configure: (c) => set({ ...EMPTY, ...c }),
}));

let focusKey = 0;
export const nextFocusKey = () => ++focusKey;
