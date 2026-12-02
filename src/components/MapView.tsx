import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, LayerSpecification, MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { BBox, Category, Item, Mark, RegionData, SourceName } from '../types';
import type { RegionConfig } from '../data/regions';

/** Map colours. The map is drawn from local GeoJSON only: no tile server is needed. */
export const C = {
  ocean: '#a9cbe0',
  oceanActive: '#9cc2da',
  context: '#e6e1d6',
  contextLine: '#c9c1b0',
  land: ['#f4e6c3', '#ecdcb0', '#f1d9b5', '#e7e2b8', '#f3d6c0', '#e9dcc4', '#efe3a8'],
  landPlain: '#f1e7cf',
  border: '#9b8b6e',
  water: '#6fa8cc',
  river: '#4a8fbf',
  range: '#8b5e3c',
  peak: '#6b3f22',
  region: '#d9a441',
  hover: '#fff3a3',
  correct: '#3fae5a',
  wrong: '#e05545',
  target: '#f2a516',
  selected: '#5b7cfa',
};

type Tone = Mark | 'plain';

export interface MapLabel {
  item: Item;
  text: string;
  tone?: Tone;
}

export interface MapViewProps {
  data: RegionData;
  region: RegionConfig;
  /** Categories that are drawn prominently and can be clicked */
  active: Category[];
  marks?: Record<string, Mark>;
  labels?: MapLabel[];
  /** Change `key` to fly to the bbox again */
  focus?: { bbox: BBox; key: number; maxZoom?: number; padding?: Padding } | null;
  onPick?: (hits: Item[]) => void;
  /** Return a name to show a tooltip on hover, or null for no tooltip */
  tooltip?: (item: Item) => string | null;
  /** Highlight places on hover */
  hover?: boolean;
}

/** Layers that answer clicks, per category. */
const HIT_LAYERS: Record<Category, string[]> = {
  countries: ['countries-fill', 'countries-tiny'],
  rivers: ['rivers-hit'],
  lakes: ['lakes-fill'],
  seas: ['seas-fill'],
  mountains: ['peaks-hit', 'ranges-fill'],
  regions: ['regions-fill'],
};

/** Layers shown only while their category is active. */
const CATEGORY_ONLY_LAYERS: Record<Category, string[]> = {
  countries: ['countries-tiny'],
  rivers: ['rivers-hit'],
  lakes: [],
  seas: ['seas-fill', 'seas-line'],
  mountains: ['ranges-fill', 'ranges-line', 'peaks-hit', 'peaks'],
  regions: ['regions-fill', 'regions-line'],
};

const LAYER_SOURCE: Record<string, SourceName | 'countries-tiny'> = {
  'countries-fill': 'countries',
  'countries-tiny': 'countries-tiny',
  'rivers-hit': 'rivers',
  'lakes-fill': 'lakes',
  'seas-fill': 'seas',
  'peaks-hit': 'peaks',
  'ranges-fill': 'ranges',
  'regions-fill': 'regions',
};

function stateColor(base: ExpressionSpecification | string, hover: string = C.hover): ExpressionSpecification {
  return [
    'case',
    ['==', ['feature-state', 'mark'], 'correct'], C.correct,
    ['==', ['feature-state', 'mark'], 'wrong'], C.wrong,
    ['==', ['feature-state', 'mark'], 'target'], C.target,
    ['==', ['feature-state', 'mark'], 'selected'], C.selected,
    ['boolean', ['feature-state', 'hover'], false], hover,
    base,
  ] as ExpressionSpecification;
}

const marked: ExpressionSpecification = ['any', ['to-boolean', ['feature-state', 'mark']], ['boolean', ['feature-state', 'hover'], false]];

const countryColor: ExpressionSpecification = [
  'match', ['get', 'mc'],
  1, C.land[0], 2, C.land[1], 3, C.land[2], 4, C.land[3], 5, C.land[4], 6, C.land[5], 7, C.land[6],
  C.landPlain,
];

function buildLayers(): LayerSpecification[] {
  return [
    { id: 'background', type: 'background', paint: { 'background-color': C.ocean } },
    {
      id: 'seas-fill', type: 'fill', source: 'seas',
      paint: { 'fill-color': stateColor(C.oceanActive, '#c9e3f2'), 'fill-opacity': ['case', marked, 0.85, 0.6] },
    },
    {
      id: 'seas-line', type: 'line', source: 'seas',
      paint: { 'line-color': '#ffffff', 'line-opacity': 0.55, 'line-width': 1, 'line-dasharray': [3, 3] },
    },
    { id: 'context-fill', type: 'fill', source: 'context', paint: { 'fill-color': C.context } },
    { id: 'context-line', type: 'line', source: 'context', paint: { 'line-color': C.contextLine, 'line-width': 0.6 } },
    { id: 'countries-fill', type: 'fill', source: 'countries', paint: { 'fill-color': stateColor(countryColor) } },
    {
      id: 'countries-line', type: 'line', source: 'countries',
      paint: { 'line-color': C.border, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.6, 6, 1.4] },
    },
    {
      id: 'regions-fill', type: 'fill', source: 'regions',
      paint: { 'fill-color': stateColor(C.region), 'fill-opacity': ['case', marked, 0.75, 0.3] },
    },
    {
      id: 'regions-line', type: 'line', source: 'regions',
      paint: { 'line-color': '#a67a22', 'line-width': 1, 'line-dasharray': [2, 2] },
    },
    {
      id: 'ranges-fill', type: 'fill', source: 'ranges',
      paint: { 'fill-color': stateColor(C.range), 'fill-opacity': ['case', marked, 0.8, 0.35] },
    },
    { id: 'ranges-line', type: 'line', source: 'ranges', paint: { 'line-color': C.range, 'line-width': 1 } },
    { id: 'lakes-fill', type: 'fill', source: 'lakes', paint: { 'fill-color': stateColor(C.water, '#9fd0ee') } },
    { id: 'lakes-line', type: 'line', source: 'lakes', paint: { 'line-color': '#4f86ad', 'line-width': 0.6 } },
    {
      id: 'rivers', type: 'line', source: 'rivers',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': stateColor(C.river, '#1d6fb8'), 'line-width': 1.2 },
    },
    {
      id: 'rivers-hit', type: 'line', source: 'rivers',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 16 },
    },
    {
      id: 'countries-tiny', type: 'circle', source: 'countries-tiny',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 5, 6, 9],
        'circle-color': stateColor(countryColor),
        'circle-opacity': 0.9,
        'circle-stroke-color': C.border,
        'circle-stroke-width': 1.2,
      },
    },
    {
      id: 'peaks-hit', type: 'circle', source: 'peaks',
      paint: { 'circle-radius': 12, 'circle-opacity': 0, 'circle-color': '#000' },
    },
    {
      id: 'peaks', type: 'circle', source: 'peaks',
      paint: {
        'circle-radius': ['case', marked, 8, 5.5],
        'circle-color': stateColor(C.peak, '#c9732f'),
        'circle-stroke-color': '#fff',
        'circle-stroke-width': 1.5,
      },
    },
  ];
}

export function MapView({ data, region, active, marks, labels, focus, onPick, tooltip, hover = true }: MapViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  // Keep latest props in refs so map event handlers stay stable.
  const props = useRef({ active, onPick, tooltip, hover, data });
  props.current = { active, onPick, tooltip, hover, data };

  // ---- create the map once ---------------------------------------------------
  useEffect(() => {
    if (!container.current) return;
    const [w, s, e, n] = region.bounds;
    const map = new maplibregl.Map({
      container: container.current,
      style: { version: 8, sources: {}, layers: [] },
      bounds: [[w, s], [e, n]],
      fitBoundsOptions: { padding: panelPadding() },
      maxBounds: [[region.maxBounds[0], region.maxBounds[1]], [region.maxBounds[2], region.maxBounds[3]]],
      minZoom: 1,
      maxZoom: 9,
      dragRotate: false,
      pitchWithRotate: false,
      renderWorldCopies: false,
      attributionControl: { compact: true, customAttribution: 'Map data: Natural Earth' },
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    mapRef.current = map;

    let loaded = false;
    map.on('load', () => {
      const d = props.current.data;
      for (const [name, fc] of Object.entries(d.geojson)) {
        map.addSource(name, { type: 'geojson', data: fc, promoteId: name === 'context' ? undefined : 'id' });
      }
      const tiny: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: d.items
          .filter((i) => i.source === 'countries' && i.tiny)
          .map((i) => ({
            type: 'Feature',
            properties: { id: i.id, mc: (d.geojson.countries.features.find((f) => f.properties?.id === i.id)?.properties?.mc) ?? 0 },
            geometry: { type: 'Point', coordinates: i.label },
          })),
      };
      map.addSource('countries-tiny', { type: 'geojson', data: tiny, promoteId: 'id' });
      for (const layer of buildLayers()) map.addLayer(layer);
      loaded = true;
      setReady(true);
    });

    // ---- hit testing ----
    const hitsAt = (point: maplibregl.Point): Item[] => {
      const layers = props.current.active.flatMap((c) => HIT_LAYERS[c]).filter((l) => map.getLayer(l));
      if (!layers.length) return [];
      const pad = 6;
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [[point.x - pad, point.y - pad], [point.x + pad, point.y + pad]];
      const precise = layers.filter((l) => l.endsWith('-fill'));
      const fuzzy = layers.filter((l) => !l.endsWith('-fill'));
      const feats: MapGeoJSONFeature[] = [
        ...(fuzzy.length ? map.queryRenderedFeatures(box, { layers: fuzzy }) : []),
        ...(precise.length ? map.queryRenderedFeatures(point, { layers: precise }) : []),
      ];
      const seen = new Set<string>();
      const items: Item[] = [];
      for (const f of feats) {
        const src = LAYER_SOURCE[f.layer.id];
        const source = src === 'countries-tiny' ? 'countries' : src;
        const key = `${props.current.data.regionId}/${source}/${f.properties.id}`;
        const item = props.current.data.byKey.get(key);
        if (item && !seen.has(key)) {
          seen.add(key);
          items.push(item);
        }
      }
      // Points and lines first (they are small targets), then the smallest area.
      const rank = (i: Item) => (i.source === 'peaks' ? 0 : i.source === 'rivers' ? 1 : i.tiny ? 2 : 3);
      return items.sort((a, b) => rank(a) - rank(b) || a.area - b.area);
    };

    let hovered: Item | null = null;
    const setHover = (item: Item | null) => {
      if (hovered?.key === item?.key) return;
      if (hovered) setItemState(map, hovered, { hover: false });
      hovered = item;
      if (item && props.current.hover) setItemState(map, item, { hover: true });
      map.getCanvas().style.cursor = item ? 'pointer' : '';
    };

    map.on('mousemove', (ev) => {
      if (!loaded) return;
      const item = hitsAt(ev.point)[0] ?? null;
      setHover(item);
      const text = item && props.current.tooltip ? props.current.tooltip(item) : null;
      setTip(text ? { x: ev.point.x, y: ev.point.y, text } : null);
    });
    map.on('mouseout', () => {
      setHover(null);
      setTip(null);
    });
    map.on('click', (ev) => {
      const hits = hitsAt(ev.point);
      props.current.onPick?.(hits);
      // On touch screens there is no hover, so show the tooltip on tap.
      const item = hits[0];
      const text = item && props.current.tooltip ? props.current.tooltip(item) : null;
      setTip(text ? { x: ev.point.x, y: ev.point.y, text } : null);
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // The map is created once per region.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region.id]);

  // ---- which categories are visible -----------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const [cat, layers] of Object.entries(CATEGORY_ONLY_LAYERS)) {
      const on = active.includes(cat as Category);
      for (const l of layers) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none');
    }
    const countriesOn = active.includes('countries');
    map.setPaintProperty('countries-fill', 'fill-color', countriesOn ? stateColor(countryColor) : C.landPlain);
    map.setPaintProperty('countries-line', 'line-opacity', countriesOn ? 1 : 0.45);
    const riversOn = active.includes('rivers');
    map.setPaintProperty('rivers', 'line-width', riversOn
      ? ['interpolate', ['linear'], ['zoom'], 2, ['case', marked, 4, 2], 6, ['case', marked, 7, 3.5]]
      : ['interpolate', ['linear'], ['zoom'], 2, 0.8, 6, 1.6]);
    map.setPaintProperty('rivers', 'line-opacity', riversOn ? 1 : 0.6);
    const seasOn = active.includes('seas');
    map.setPaintProperty('background', 'background-color', seasOn ? C.oceanActive : C.ocean);
  }, [active, ready]);

  // ---- marks (feature-state) ------------------------------------------------
  const prevMarks = useRef<Record<string, Mark>>({});
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const next = marks ?? {};
    for (const key of Object.keys(prevMarks.current)) {
      if (!(key in next)) {
        const item = data.byKey.get(key);
        if (item) setItemState(map, item, { mark: null });
      }
    }
    for (const [key, mark] of Object.entries(next)) {
      const item = data.byKey.get(key);
      if (item) setItemState(map, item, { mark });
    }
    prevMarks.current = { ...next };
  }, [marks, ready, data]);

  // ---- labels (HTML markers, so no font server is needed) --------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !labels?.length) return;
    const markers = labels.map(({ item, text, tone = 'plain' }) => {
      const el = document.createElement('div');
      el.className = `map-label map-label--${tone}`;
      el.textContent = text;
      return new maplibregl.Marker({ element: el, anchor: item.source === 'peaks' ? 'bottom' : 'center', offset: item.source === 'peaks' ? [0, -8] : [0, 0] })
        .setLngLat(item.label)
        .addTo(map);
    });
    return () => markers.forEach((m) => m.remove());
  }, [labels, ready]);

  // ---- focus ------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;
    const [w, s, e, n] = clampBBox(focus.bbox, region.bounds);
    map.fitBounds([[w, s], [e, n]], { padding: focus.padding ?? questionPadding(), maxZoom: focus.maxZoom ?? 5, duration: 700 });
  }, [focus?.key, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="absolute inset-0">
      {/* Inline style: maplibre's CSS sets `.maplibregl-map { position: relative }`,
          which would override the `absolute inset-0` classes and collapse the map to 0px. */}
      <div ref={container} className="absolute inset-0" style={{ position: 'absolute', inset: 0 }} />
      {tip && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[130%] whitespace-nowrap rounded-md bg-stone-900/85 px-2 py-1 text-sm font-medium text-white shadow"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}

function setItemState(map: maplibregl.Map, item: Item, state: Record<string, unknown>) {
  if (!map.getSource(item.source)) return;
  map.setFeatureState({ source: item.source, id: item.id }, state);
  if (item.source === 'countries' && item.tiny && map.getSource('countries-tiny')) {
    map.setFeatureState({ source: 'countries-tiny', id: item.id }, state);
  }
}

type Padding = { top: number; bottom: number; left: number; right: number };

const isDesktop = () => window.innerWidth >= 768;

/** Room for the side panel (desktop) or bottom sheet (phone). */
export function panelPadding(): Padding {
  return isDesktop()
    ? { top: 70, bottom: 20, left: 410, right: 30 }
    : { top: 60, bottom: Math.round(window.innerHeight * 0.45), left: 10, right: 10 };
}

/** Room for the question card at the top. */
function questionPadding(): Padding {
  return isDesktop()
    ? { top: 190, bottom: 60, left: 80, right: 80 }
    : { top: 260, bottom: 40, left: 30, right: 30 };
}

function clampBBox(b: BBox, to: BBox): BBox {
  const w = Math.max(b[0], to[0] - 10);
  const s = Math.max(b[1], to[1] - 10);
  const e = Math.min(b[2], to[2] + 10);
  const n = Math.min(b[3], to[3] + 10);
  return w < e && s < n ? [w, s, e, n] : to;
}
