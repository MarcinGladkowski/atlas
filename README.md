# Atlas Trainer

A map learning game that runs in the browser. No accounts: progress is saved in your browser (localStorage).

The first scope is **Africa**: 55 countries, 30 rivers, 17 lakes, 17 seas and oceans,
27 mountain ranges and peaks, and 16 deserts and regions. Names are in **Polish and English**.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

The browser opens at http://localhost:5173. Everything, including the map, is served locally; no tile server or internet connection is needed after `npm install`.

## Deploy to Cloudflare Pages

The app is a static site: `npm run build` writes it to `dist/`, and nothing needs a server.

```bash
npm run build                 # type-checks and writes dist/
cf auth login                 # once, to sign in to Cloudflare
npm run deploy                # builds, then runs: cf pages deploy dist
```

## Game modes

| Mode | How it works |
| --- | --- |
| **Explore** | Browse the map. Hover or tap a place to see its name, search the list, or turn on all names. |
| **Find on map** | You get a name, you click the place. A wrong click shows what you clicked and where the answer was. |
| **Name it** | A place is highlighted and the map zooms to it. Pick from 4 options (keys 1 to 4) or type the name. Typing accepts Polish or English, ignores accents, words like "Lake" or "Jezioro", and small typos. |
| **Timed challenge** | Find as many places as you can in 60 or 120 seconds. Best scores are saved per category mix. |

Pick any mix of categories on the home screen. After each round you see your mistakes on the map and can practise just those.

### Spaced repetition

Every place sits in a box from 0 to 5 (Leitner system). A right answer moves it up one box, a wrong answer sends it back to 0. Rounds pick places from low boxes much more often, and places you just answered are pushed back for a few minutes. A place in box 4 or 5 counts as "mastered" on the home screen. The coloured dots in Explore show each place's box (grey = not seen yet, red to green = box 0 to 5).

## Project layout

```
public/data/africa/     Map data per region (GeoJSON, generated)
scripts/prepare_data.py Builds the Africa map data from Natural Earth
scripts/prepare_americas.py Builds the Americas map data (reuses prepare_data.py)
src/
  components/MapView.tsx  MapLibre map drawn from local GeoJSON only
  data/regions.ts         Scopes (Africa and Americas now; Europe, Asia, World ready to add)
  data/loadRegion.ts      Loads a region's GeoJSON into game items
  game/srs.ts             Spaced repetition (box weights, picking questions)
  game/answers.ts         Typed-answer matching and multiple-choice options
  screens/                Home, Explore, Find on map (+ timed), Name it, Results
  store/                  Zustand stores: settings, progress (both persisted), game, map
  i18n.ts                 Polish and English UI text
```

Stack: Vite, React, TypeScript, MapLibre GL JS, Zustand, Tailwind CSS.

## Adding a new region

1. Add curated lists for the region in `scripts/prepare_data.py` (each place has an English name, a Polish name and the Natural Earth names it is built from) and point `REGION`/bboxes at it.
2. Run `npm run data` for Africa or `npm run data:americas` for the Americas (needs Python 3). It downloads Natural Earth once into `.natural-earth/` and writes `public/data/<region>/`.
3. Set `available: true` for the region in `src/data/regions.ts`.

## Data

Map data: [Natural Earth](https://www.naturalearthdata.com/) (public domain), simplified with mapshaper.
Natural Earth shows Somaliland as part of Somalia here and Western Sahara as its own territory.
