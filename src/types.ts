export type Lang = 'en' | 'pl';

export type Category = 'countries' | 'rivers' | 'lakes' | 'seas' | 'mountains' | 'regions';

export const ALL_CATEGORIES: Category[] = ['countries', 'rivers', 'lakes', 'seas', 'mountains', 'regions'];

/** One GeoJSON file inside public/data/<region>/ */
export type SourceName = 'countries' | 'rivers' | 'lakes' | 'seas' | 'ranges' | 'peaks' | 'regions';

export type Mode = 'learn' | 'find' | 'name' | 'timed';

export type BBox = [number, number, number, number]; // west, south, east, north

/** A learnable place. */
export interface Item {
  /** Unique across regions: "<region>/<source>/<id>" */
  key: string;
  id: string;
  cat: Category;
  source: SourceName;
  kind: string;
  en: string;
  pl: string;
  label: [number, number];
  bbox: BBox;
  area: number;
  elevation?: number;
  tiny?: boolean;
}

export interface RegionData {
  regionId: string;
  items: Item[];
  byKey: Map<string, Item>;
  geojson: Record<SourceName | 'context', GeoJSON.FeatureCollection>;
}

/** Visual state of an item on the map. */
export type Mark = 'correct' | 'wrong' | 'target' | 'selected';
