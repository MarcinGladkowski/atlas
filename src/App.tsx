import { useEffect, useState } from 'react';
import { MapView } from './components/MapView';
import { TopBar } from './components/TopBar';
import { Scooter } from './components/Scooter';
import { Home } from './screens/Home';
import { LearnMode } from './screens/LearnMode';
import { FindMode } from './screens/FindMode';
import { NameMode } from './screens/NameMode';
import { Results } from './screens/Results';
import { loadRegion } from './data/loadRegion';
import { getRegion } from './data/regions';
import { useGame } from './store/game';
import { useMapConfig } from './store/map';
import { useSettings } from './store/settings';
import { useT } from './i18n';
import type { RegionData } from './types';

export default function App() {
  const regionId = useSettings((s) => s.region);
  const region = getRegion(regionId);
  const [data, setData] = useState<RegionData | null>(null);
  const [error, setError] = useState(false);
  const screen = useGame((s) => s.screen);
  const map = useMapConfig();
  const t = useT();

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(false);
    loadRegion(region.id)
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [region.id]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#a9cbe0] text-stone-800">
      {data && (
        <MapView
          key={region.id}
          data={data}
          region={region}
          active={map.active}
          marks={map.marks}
          labels={map.labels}
          focus={map.focus}
          onPick={map.onPick}
          tooltip={map.tooltip}
          hover={map.hover}
        />
      )}

      <TopBar />

      {!data && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="rounded-xl bg-white/90 px-5 py-3 font-medium shadow">{error ? t.loadError : t.loading}</div>
        </div>
      )}

      {data && screen.name === 'home' && <Home data={data} />}
      {data && screen.name === 'play' && screen.mode === 'learn' && <LearnMode key={screen.round} data={data} items={screen.items} />}
      {data && screen.name === 'play' && (screen.mode === 'find' || screen.mode === 'timed') && (
        <FindMode key={screen.round} data={data} items={screen.items} timed={screen.mode === 'timed'} />
      )}
      {data && screen.name === 'play' && screen.mode === 'name' && <NameMode key={screen.round} data={data} items={screen.items} />}
      {data && screen.name === 'results' && <Results data={data} result={screen.result} />}

      <Scooter />
    </div>
  );
}
