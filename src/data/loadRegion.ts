import type { BBox, Item, RegionData, SourceName } from '../types';
import { getRegion, SOURCE_CATEGORY } from './regions';

const cache = new Map<string, Promise<RegionData>>();

function geomBBox(geom: GeoJSON.Geometry): BBox {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [x, y] = c as number[];
      if (x < w) w = x;
      if (x > e) e = x;
      if (y < s) s = y;
      if (y > n) n = y;
    } else if (Array.isArray(c)) {
      c.forEach(visit);
    }
  };
  if ('coordinates' in geom) visit(geom.coordinates);
  return [w, s, e, n];
}

async function fetchJson(url: string): Promise<GeoJSON.FeatureCollection> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}`);
  return res.json();
}

export function loadRegion(regionId: string): Promise<RegionData> {
  let p = cache.get(regionId);
  if (!p) {
    p = doLoad(regionId);
    cache.set(regionId, p);
  }
  return p;
}

async function doLoad(regionId: string): Promise<RegionData> {
  const region = getRegion(regionId);
  const base = `${import.meta.env.BASE_URL}data/${region.id}/`;
  const names: (SourceName | 'context')[] = [...region.sources, 'context'];
  const files = await Promise.all(names.map((n) => fetchJson(`${base}${n}.geojson`)));
  const geojson = Object.fromEntries(names.map((n, i) => [n, files[i]])) as RegionData['geojson'];

  const items: Item[] = [];
  for (const source of region.sources) {
    for (const f of geojson[source].features) {
      const p = f.properties as Record<string, unknown>;
      const bbox = geomBBox(f.geometry);
      items.push({
        key: `${region.id}/${source}/${p.id}`,
        id: String(p.id),
        cat: SOURCE_CATEGORY[source],
        source,
        kind: String(p.kind),
        en: String(p.en),
        pl: String(p.pl),
        label: [Number(p.lx ?? (bbox[0] + bbox[2]) / 2), Number(p.ly ?? (bbox[1] + bbox[3]) / 2)],
        bbox,
        area: Number(p.area ?? 0),
        elevation: p.elevation == null ? undefined : Number(p.elevation),
        tiny: Boolean(p.tiny),
      });
    }
  }
  return { regionId: region.id, items, byKey: new Map(items.map((i) => [i.key, i])), geojson };
}
