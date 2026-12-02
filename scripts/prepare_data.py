#!/usr/bin/env python3
"""
Builds the game data for one region (currently Africa) from Natural Earth.

You only need this to regenerate public/data/<region>/*.geojson.
The app already ships with the generated files.

Usage:
    python3 scripts/prepare_data.py [path/to/natural-earth-geojson-dir]

The input directory must contain these files from
https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
    ne_50m_admin_0_countries.geojson
    ne_10m_rivers_lake_centerlines.geojson
    ne_50m_lakes.geojson
    ne_10m_geography_marine_polys.geojson
    ne_50m_geography_regions_polys.geojson
    ne_10m_geography_regions_elevation_points.geojson
If they are missing they are downloaded automatically.

Simplification and label points use mapshaper (installed as a dev dependency).
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGION = "africa"
OUT = os.path.join(ROOT, "public", "data", REGION)
NE_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
FILES = [
    "ne_50m_admin_0_countries",
    "ne_10m_rivers_lake_centerlines",
    "ne_50m_lakes",
    "ne_10m_geography_marine_polys",
    "ne_50m_geography_regions_polys",
    "ne_10m_geography_regions_elevation_points",
]

# Bounding boxes: [west, south, east, north]
AFRICA_BBOX = (-20, -36, 52, 38)        # used to pick rivers
VIEW_BBOX = (-40, -50, 80, 50)          # used to clip oceans and context land

# ----------------------------------------------------------------------------
# Curated lists (English / Polish). Keys are Natural Earth names.
# ----------------------------------------------------------------------------

# river id -> (english, polish, [Natural Earth segment names])
RIVERS = {
    "nile": ("Nile", "Nil", ["Nile", "Bahr el Jebel", "El Bahr el Abyad", "Albert Nile",
                             "Victoria Nile", "Rosetta Branch", "Damietta Branch"]),
    "blue-nile": ("Blue Nile", "Nil Błękitny", ["Abay", "El Bahr el Azraq"]),
    "congo": ("Congo", "Kongo", ["Congo", "Lualaba"]),
    "niger": ("Niger", "Niger", ["Niger"]),
    "benue": ("Benue", "Benue", ["Benue", "Bénoué"]),
    "zambezi": ("Zambezi", "Zambezi", ["Zambezi"]),
    "orange": ("Orange", "Oranje", ["Orange"]),
    "vaal": ("Vaal", "Vaal", ["Vaal"]),
    "limpopo": ("Limpopo", "Limpopo", ["Limpopo"]),
    "senegal": ("Senegal", "Senegal", ["Sénégal", "Bafing"]),
    "gambia": ("Gambia", "Gambia", ["Gambia"]),
    "volta": ("Volta", "Wolta", ["Volta", "Mouhoun", "Nakanbé"]),
    "ubangi": ("Ubangi", "Ubangi", ["Ubangi", "Uele"]),
    "kasai": ("Kasai", "Kasai", ["Kasai"]),
    "okavango": ("Okavango", "Okawango", ["Okavango", "Cubango"]),
    "cunene": ("Cunene", "Kunene", ["Cunene"]),
    "cuanza": ("Cuanza", "Kwanza", ["Cuanza"]),
    "ogooue": ("Ogooué", "Ogowe", ["Ogooué"]),
    "sanaga": ("Sanaga", "Sanaga", ["Sanaga"]),
    "chari": ("Chari", "Szari", ["Chari"]),
    "atbara": ("Atbara", "Atbara", ["Atbara"]),
    "omo": ("Omo", "Omo", ["Omo"]),
    "jubba": ("Jubba", "Dżuba", ["Jubba"]),
    "shebelle": ("Shebelle", "Szebeli", ["Shebele", "Shabeelle"]),
    "tana": ("Tana", "Tana", ["Tana"]),
    "rufiji": ("Rufiji", "Rufidżi", ["Rufiji"]),
    "ruvuma": ("Ruvuma", "Rowuma", ["Ruvuma"]),
    "kafue": ("Kafue", "Kafue", ["Kafue"]),
    "luangwa": ("Luangwa", "Luangwa", ["Luangwa"]),
    "awash": ("Awash", "Auasz", ["Awash"]),
}

# lake id -> (english, polish, [Natural Earth names])
LAKES = {
    "victoria": ("Lake Victoria", "Jezioro Wiktorii", ["Lake Victoria"]),
    "tanganyika": ("Lake Tanganyika", "Jezioro Tanganika", ["Lake Tanganyika"]),
    "malawi": ("Lake Malawi", "Jezioro Malawi (Niasa)", ["Lake Malawi"]),
    "chad": ("Lake Chad", "Jezioro Czad", ["Lake Chad"]),
    "turkana": ("Lake Turkana", "Jezioro Turkana", ["Lake Turkana"]),
    "albert": ("Lake Albert", "Jezioro Alberta", ["Lake Albert"]),
    "edward": ("Lake Edward", "Jezioro Edwarda", ["Lake Edward"]),
    "kivu": ("Lake Kivu", "Jezioro Kiwu", ["Lake Kivu"]),
    "kyoga": ("Lake Kyoga", "Jezioro Kioga", ["Lake Kyoga"]),
    "tana": ("Lake Tana", "Jezioro Tana", ["Lake Tana"]),
    "volta": ("Lake Volta", "Jezioro Wolta", ["Lake Volta"]),
    "nasser": ("Lake Nasser", "Jezioro Nasera", ["Lake Nasser"]),
    "kariba": ("Lake Kariba", "Jezioro Kariba", ["Lake Kariba"]),
    "mweru": ("Lake Mweru", "Jezioro Mweru", ["Lac Moeru"]),
    "bangweulu": ("Lake Bangweulu", "Jezioro Bangweulu", ["Lake Bangweulu"]),
    "rukwa": ("Lake Rukwa", "Jezioro Rukwa", ["Lake Rukwa"]),
    "abaya": ("Lake Abaya", "Jezioro Abaja", ["Lake Äbaya"]),
}

# sea id -> (english, polish, [Natural Earth names], kind)
SEAS = {
    "atlantic": ("Atlantic Ocean", "Ocean Atlantycki", ["North Atlantic Ocean", "South Atlantic Ocean"], "ocean"),
    "indian": ("Indian Ocean", "Ocean Indyjski", ["INDIAN OCEAN"], "ocean"),
    "mediterranean": ("Mediterranean Sea", "Morze Śródziemne", ["Mediterranean Sea"], "sea"),
    "red-sea": ("Red Sea", "Morze Czerwone", ["Red Sea"], "sea"),
    "arabian-sea": ("Arabian Sea", "Morze Arabskie", ["Arabian Sea"], "sea"),
    "gulf-of-guinea": ("Gulf of Guinea", "Zatoka Gwinejska", ["Gulf of Guinea"], "gulf"),
    "gulf-of-aden": ("Gulf of Aden", "Zatoka Adeńska", ["Gulf of Aden"], "gulf"),
    "gulf-of-sidra": ("Gulf of Sidra", "Wielka Syrta", ["Gulf of Sidra"], "gulf"),
    "gulf-of-gabes": ("Gulf of Gabès", "Mała Syrta", ["Gulf of Gabès"], "gulf"),
    "gulf-of-suez": ("Gulf of Suez", "Zatoka Sueska", ["Gulf of Suez"], "gulf"),
    "gulf-of-aqaba": ("Gulf of Aqaba", "Zatoka Akaba", ["Gulf of Aqaba"], "gulf"),
    "bight-of-benin": ("Bight of Benin", "Zatoka Beninu", ["Bight of Benin"], "gulf"),
    "bight-of-biafra": ("Bight of Biafra", "Zatoka Biafra", ["Bight of Biafra"], "gulf"),
    "mozambique-channel": ("Mozambique Channel", "Kanał Mozambicki", ["Mozambique Channel"], "strait"),
    "gibraltar": ("Strait of Gibraltar", "Cieśnina Gibraltarska", ["Strait of Gibraltar"], "strait"),
    "bab-el-mandeb": ("Bab-el-Mandeb", "Cieśnina Bab al-Mandab", ["Bab el Mandeb"], "strait"),
    "alboran": ("Alboran Sea", "Morze Alborańskie", ["Alboran Sea"], "sea"),
}

# id -> (english, polish, [Natural Earth names], kind)
RANGES = {
    "atlas": ("Atlas Mountains", "Góry Atlas", ["ATLAS MOUNTAINS"], "range"),
    "high-atlas": ("High Atlas", "Atlas Wysoki", ["HAUT ATLAS"], "range"),
    "anti-atlas": ("Anti-Atlas", "Antyatlas", ["Anti Atlas"], "range"),
    "saharan-atlas": ("Saharan Atlas", "Atlas Saharyjski", ["ATLAS SAHARIEN"], "range"),
    "ethiopian-highlands": ("Ethiopian Highlands", "Wyżyna Abisyńska", ["ETHIOPIAN HIGHLANDS"], "range"),
    "drakensberg": ("Drakensberg", "Góry Smocze", ["DRAKENSBERG"], "range"),
    "tibesti": ("Tibesti Mountains", "Tibesti", ["TIBESTI MTS."], "range"),
    "ahaggar": ("Ahaggar Mountains", "Ahaggar", ["AHAGGAR MTS."], "range"),
    "air": ("Aïr Mountains", "Góry Aïr", ["AÏR MTS."], "range"),
    "mitumba": ("Mitumba Mountains", "Góry Mitumba", ["MITUMBA MTS."], "range"),
    "crystal": ("Crystal Mountains", "Góry Kryształowe", ["CRYSTAL MOUNTAINS"], "range"),
}

# peak id -> (english, polish, Natural Earth name)
PEAKS = {
    "kilimanjaro": ("Mount Kilimanjaro", "Kilimandżaro", "Mount Kilimanjaro"),
    "kenya": ("Mount Kenya", "Kenia (góra)", "Mount Kenya"),
    "stanley": ("Mount Stanley (Rwenzori)", "Góra Stanleya (Ruwenzori)", "Mount Stanley"),
    "ras-dashen": ("Ras Dashen", "Ras Daszan", "Ras Dejen"),
    "elgon": ("Mount Elgon", "Elgon", "Mount Elgon"),
    "karisimbi": ("Karisimbi", "Karisimbi", "Volcan Karisimbi"),
    "toubkal": ("Toubkal", "Tubkal", "Jebel Toubkal"),
    "cameroon": ("Mount Cameroon", "Kamerun (góra)", "Mont Cameroun"),
    "thabana-ntlenyana": ("Thabana Ntlenyana", "Thabana Ntlenyana", "Thabana Ntlenyana"),
    "emi-koussi": ("Emi Koussi", "Emi Koussi", "Emi Koussi"),
    "tahat": ("Tahat", "Tahat", "Tahat"),
    "jebel-marra": ("Jebel Marra", "Dżabal Marra", "Jabal Marrah"),
    "maromokotro": ("Maromokotro", "Maromokotro", "Maromokotro"),
    "brandberg": ("Brandberg", "Brandberg", "Brandberg"),
    "sapitwa": ("Sapitwa (Mulanje)", "Sapitwa (Mulanje)", "Sapitwa Peak"),
    "mafadi": ("Mafadi", "Mafadi", "Mafadi"),
}

# id -> (english, polish, [Natural Earth names], kind)
REGIONS = {
    "sahara": ("Sahara", "Sahara", ["SAHARA"], "desert"),
    "kalahari": ("Kalahari Desert", "Kalahari", ["KALAHARI DESERT"], "desert"),
    "namib": ("Namib Desert", "Namib", ["NAMIB DESERT"], "desert"),
    "libyan-desert": ("Libyan Desert", "Pustynia Libijska", ["LIBYAN DESERT"], "desert"),
    "nubian-desert": ("Nubian Desert", "Pustynia Nubijska", ["NUBIAN DESERT"], "desert"),
    "sahel": ("Sahel", "Sahel", ["SAHEL"], "plain"),
    "congo-basin": ("Congo Basin", "Kotlina Konga", ["CONGO BASIN"], "basin"),
    "rift-valley": ("Great Rift Valley", "Wielkie Rowy Afrykańskie", ["GREAT RIFT VALLEY"], "valley"),
    "horn-of-africa": ("Horn of Africa (Somali Peninsula)", "Róg Afryki (Półwysep Somalijski)", ["SOMALI PENINSULA"], "peninsula"),
    "niger-delta": ("Niger Delta", "Delta Nigru", ["Niger Delta"], "delta"),
    "nile-delta": ("Nile Delta", "Delta Nilu", ["Nile Delta"], "delta"),
    "sudd": ("Sudd", "Sudd", ["SUDD"], "wetland"),
    "katanga": ("Katanga Plateau", "Wyżyna Katanga", ["KATANGA PLATEAU"], "plateau"),
    "adamawa": ("Adamawa Plateau", "Wyżyna Adamawa", ["Adamawa Plateau"], "plateau"),
    "madagascar": ("Madagascar (island)", "Madagaskar (wyspa)", ["MADAGASCAR"], "island"),
    "canary-islands": ("Canary Islands", "Wyspy Kanaryjskie", ["ISLAS CANARIAS"], "island"),
}

# Island countries and tiny states get a clickable circle so they can be found.
TINY_COUNTRIES = {"CPV", "COM", "STP", "MUS", "SYC", "GMB", "SWZ", "LSO", "DJI", "RWA", "BDI", "GNQ"}


# ----------------------------------------------------------------------------
def load(ne_dir, name):
    path = os.path.join(ne_dir, name + ".geojson")
    if not os.path.exists(path):
        print("downloading", name)
        urllib.request.urlretrieve(NE_URL + name + ".geojson", path)
    with open(path, encoding="utf-8") as f:
        return json.load(f)["features"]


def all_coords(geom):
    t, c = geom["type"], geom["coordinates"]
    if t == "Point":
        return [c]
    if t == "LineString":
        return c
    if t in ("MultiLineString", "Polygon"):
        return [p for r in c for p in r]
    if t == "MultiPolygon":
        return [p for poly in c for r in poly for p in r]
    return []


def in_bbox(pt, b):
    return b[0] <= pt[0] <= b[2] and b[1] <= pt[1] <= b[3]


def merge_geoms(geoms):
    """Merge a list of (Multi)Polygon or (Multi)LineString geometries."""
    polys, lines = [], []
    for g in geoms:
        t, c = g["type"], g["coordinates"]
        if t == "Polygon":
            polys.append(c)
        elif t == "MultiPolygon":
            polys.extend(c)
        elif t == "LineString":
            lines.append(c)
        elif t == "MultiLineString":
            lines.extend(c)
    if polys:
        return {"type": "MultiPolygon", "coordinates": polys}
    return {"type": "MultiLineString", "coordinates": lines}


def ring_area(ring):
    """Approximate area in km² of a lon/lat ring."""
    a = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        a += math.radians(x2 - x1) * (2 + math.sin(math.radians(y1)) + math.sin(math.radians(y2)))
    return abs(a * 6371.0 ** 2 / 2)


def geom_area(g):
    if g["type"] == "Polygon":
        polys = [g["coordinates"]]
    elif g["type"] == "MultiPolygon":
        polys = g["coordinates"]
    else:
        return 0
    return sum(ring_area(p[0]) - sum(ring_area(h) for h in p[1:]) for p in polys)


def line_label(g):
    """Midpoint of the longest part of a line geometry."""
    parts = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
    best = max(parts, key=len)
    return best[len(best) // 2]


def feature(fid, en, pl, cat, kind, geom, **extra):
    props = {"id": fid, "en": en, "pl": pl, "cat": cat, "kind": kind}
    props.update(extra)
    return {"type": "Feature", "properties": props, "geometry": geom}


def write_raw(path, feats):
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": feats}, f, ensure_ascii=False)


def mapshaper(args):
    exe = os.path.join(ROOT, "node_modules", ".bin", "mapshaper")
    subprocess.run([exe] + args, check=True)


def finish_polygons(raw, out, simplify, clip=None, label=True, dissolve=None):
    args = ["-i", raw]
    if dissolve:
        # Merge parts that share an id (e.g. Somaliland into Somalia) so no inner border is drawn.
        args += ["-dissolve2", "id", "copy-fields=" + dissolve]
    if clip:
        args += ["-clip", "bbox=%s" % ",".join(map(str, clip))]
    args += ["-simplify", simplify, "keep-shapes"]
    if label:
        args += ["-each", "lx=Math.round(this.innerX*1000)/1000, ly=Math.round(this.innerY*1000)/1000"]
    args += ["-o", out, "format=geojson", "precision=0.001", "force"]
    mapshaper(args)


def main():
    ne_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".natural-earth")
    os.makedirs(ne_dir, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp()

    # --- countries -----------------------------------------------------------
    countries, context = {}, []
    for f in load(ne_dir, "ne_50m_admin_0_countries"):
        p = f["properties"]
        african = p["CONTINENT"] == "Africa" or p["ADM0_A3"] in ("MUS", "SYC")
        if not african:
            context.append({"type": "Feature", "properties": {}, "geometry": f["geometry"]})
            continue
        fid = p["ADM0_A3"]
        if fid == "SOL":  # Somaliland is mapped as part of Somalia
            fid = "SOM"
        entry = countries.setdefault(fid, {"geoms": [], "p": None})
        entry["geoms"].append(f["geometry"])
        if fid == p["ADM0_A3"]:
            entry["p"] = p
    feats = []
    for fid, e in countries.items():
        p = e["p"]
        geom = merge_geoms(e["geoms"])
        en = {"Central African Rep.": "Central African Republic", "Dem. Rep. Congo": "DR Congo",
              "Eq. Guinea": "Equatorial Guinea", "S. Sudan": "South Sudan",
              "W. Sahara": "Western Sahara", "eSwatini": "Eswatini",
              "São Tomé and Principe": "São Tomé and Príncipe",
              "Congo": "Republic of the Congo"}.get(p["NAME"], p["NAME"])
        pl = {"COD": "Demokratyczna Republika Konga", "COG": "Kongo",
              "CPV": "Republika Zielonego Przylądka", "SWZ": "Eswatini",
              "ZAF": "Republika Południowej Afryki"}.get(fid, p["NAME_PL"])
        feats.append(feature(fid, en, pl, "countries", "country", geom,
                             area=round(geom_area(geom)), tiny=fid in TINY_COUNTRIES, mc=p["MAPCOLOR7"],
                             lx=p["LABEL_X"], ly=p["LABEL_Y"]))
    raw = os.path.join(tmp, "countries.json")
    write_raw(raw, feats)
    finish_polygons(raw, os.path.join(OUT, "countries.geojson"), "35%", label=False,
                    dissolve="en,pl,cat,kind,area,tiny,mc,lx,ly")

    raw = os.path.join(tmp, "context.json")
    write_raw(raw, context)
    mapshaper(["-i", raw, "-clip", "bbox=%s" % ",".join(map(str, VIEW_BBOX)),
               "-simplify", "20%", "keep-shapes", "-dissolve",
               "-o", os.path.join(OUT, "context.geojson"), "format=geojson", "precision=0.01", "force"])

    # --- rivers ---------------------------------------------------------------
    seg_to_id = {seg: rid for rid, (_, _, segs) in RIVERS.items() for seg in segs}
    parts = {}
    for f in load(ne_dir, "ne_10m_rivers_lake_centerlines"):
        name, g = f["properties"]["name"], f["geometry"]
        if not g or name not in seg_to_id:
            continue
        cs = all_coords(g)
        if not any(in_bbox(pt, AFRICA_BBOX) for pt in cs):
            continue
        parts.setdefault(seg_to_id[name], []).append(g)
    feats = []
    for rid, geoms in parts.items():
        en, pl, _ = RIVERS[rid]
        geom = merge_geoms(geoms)
        lx, ly = line_label(geom)
        feats.append(feature(rid, en, pl, "rivers", "river", geom, lx=lx, ly=ly))
    raw = os.path.join(tmp, "rivers.json")
    write_raw(raw, feats)
    mapshaper(["-i", raw, "-simplify", "10%", "keep-shapes",
               "-o", os.path.join(OUT, "rivers.geojson"), "format=geojson", "precision=0.001", "force"])

    # --- polygons from lookup tables -----------------------------------------
    def collect(features, table, name_key, cat, default_kind, region_filter=None):
        by_name = {}
        for f in features:
            p = f["properties"]
            if region_filter and not region_filter(p):
                continue
            by_name.setdefault(p[name_key], []).append(f["geometry"])
        out = []
        for fid, row in table.items():
            en, pl, names = row[0], row[1], row[2]
            kind = row[3] if len(row) > 3 else default_kind
            geoms = [g for n in names for g in by_name.get(n, [])]
            if not geoms:
                print("WARNING: missing", cat, fid)
                continue
            geom = merge_geoms(geoms)
            out.append(feature(fid, en, pl, cat, kind, geom, area=round(geom_area(geom))))
        return out

    lakes = collect(load(ne_dir, "ne_50m_lakes"), LAKES, "name", "lakes", "lake")
    raw = os.path.join(tmp, "lakes.json")
    write_raw(raw, lakes)
    finish_polygons(raw, os.path.join(OUT, "lakes.geojson"), "40%")

    seas = collect(load(ne_dir, "ne_10m_geography_marine_polys"), SEAS, "name", "seas", "sea")
    raw = os.path.join(tmp, "seas.json")
    write_raw(raw, seas)
    finish_polygons(raw, os.path.join(OUT, "seas.geojson"), "8%", clip=VIEW_BBOX)

    regions_src = load(ne_dir, "ne_50m_geography_regions_polys")
    africa_only = lambda p: p["REGION"] == "Africa"
    ranges = collect(regions_src, RANGES, "NAME", "mountains", "range", africa_only)
    raw = os.path.join(tmp, "ranges.json")
    write_raw(raw, ranges)
    finish_polygons(raw, os.path.join(OUT, "ranges.geojson"), "15%")

    regions = collect(regions_src, REGIONS, "NAME", "regions", "region", africa_only)
    raw = os.path.join(tmp, "regions.json")
    write_raw(raw, regions)
    finish_polygons(raw, os.path.join(OUT, "regions.geojson"), "10%")

    # --- peaks -----------------------------------------------------------------
    by_name = {f["properties"]["name"]: f for f in load(ne_dir, "ne_10m_geography_regions_elevation_points")
               if f["properties"]["region"] == "Africa"}
    feats = []
    for pid, (en, pl, ne_name) in PEAKS.items():
        f = by_name.get(ne_name)
        if not f:
            print("WARNING: missing peak", pid)
            continue
        x, y = f["geometry"]["coordinates"]
        feats.append(feature(pid, en, pl, "mountains", "peak",
                             {"type": "Point", "coordinates": [round(x, 3), round(y, 3)]},
                             elevation=f["properties"]["elevation"], lx=round(x, 3), ly=round(y, 3)))
    with open(os.path.join(OUT, "peaks.geojson"), "w", encoding="utf-8") as fh:
        json.dump({"type": "FeatureCollection", "features": feats}, fh, ensure_ascii=False)

    print("done ->", OUT)


if __name__ == "__main__":
    main()
