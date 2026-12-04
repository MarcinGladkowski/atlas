import type { BBox, Category, SourceName } from '../types';

export interface RegionConfig {
  id: string;
  /** Initial view */
  bounds: BBox;
  /** How far the player may pan */
  maxBounds: BBox;
  /** Which data files exist for this region */
  sources: SourceName[];
  available: boolean;
}

/**
 * Regions (scopes) the player can choose.
 * To add a region: generate public/data/<id>/*.geojson with scripts/prepare_data.py
 * and set `available: true` here.
 */
export const REGIONS: RegionConfig[] = [
  {
    id: 'africa',
    bounds: [-20, -36, 54, 38],
    maxBounds: [-60, -60, 100, 62],
    sources: ['countries', 'rivers', 'lakes', 'seas', 'ranges', 'peaks', 'regions'],
    available: true,
  },
  { id: 'europe', bounds: [-25, 34, 45, 72], maxBounds: [-60, 20, 80, 85], sources: [], available: false },
  { id: 'asia', bounds: [25, -10, 150, 60], maxBounds: [0, -30, 180, 85], sources: [], available: false },
  {
    id: 'americas',
    bounds: [-170, -56, -30, 72],
    maxBounds: [-180, -70, 0, 85],
    sources: ['countries', 'rivers', 'lakes', 'seas', 'ranges', 'peaks', 'regions'],
    available: true,
  },
  { id: 'world', bounds: [-170, -58, 180, 80], maxBounds: [-180, -85, 180, 85], sources: [], available: false },
];

export const SOURCE_CATEGORY: Record<SourceName, Category> = {
  countries: 'countries',
  rivers: 'rivers',
  lakes: 'lakes',
  seas: 'seas',
  ranges: 'mountains',
  peaks: 'mountains',
  regions: 'regions',
};

export function getRegion(id: string): RegionConfig {
  return REGIONS.find((r) => r.id === id) ?? REGIONS[0];
}
