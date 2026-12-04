#!/usr/bin/env python3
"""
Builds the game data for the Americas from Natural Earth.

Writes public/data/americas/*.geojson. It reuses the helpers in prepare_data.py.

Usage:
    python3 scripts/prepare_americas.py [path/to/natural-earth-geojson-dir]

Natural Earth files are downloaded into .natural-earth/ on first use (same as the Africa script).
"""
import json
import os
import sys
import tempfile

from prepare_data import (
    ROOT, all_coords, collect, feature, finish_polygons, geom_area,
    in_bbox, line_label, load, mapshaper, merge_geoms, write_raw,
)

REGION = "americas"
OUT = os.path.join(ROOT, "public", "data", REGION)

AMERICAS_BBOX = (-170, -58, -30, 72)    # used to pick rivers
VIEW_BBOX = (-175, -68, -20, 80)        # used to clip oceans and context land

# Independent states of North, Central, South America and the Caribbean (ADM0_A3 codes).
COUNTRIES = {
    "CAN", "USA", "MEX", "GTM", "BLZ", "HND", "SLV", "NIC", "CRI", "PAN", "CUB", "JAM", "HTI", "DOM",
    "BHS", "TTO", "BRB", "LCA", "VCT", "GRD", "ATG", "DMA", "KNA",
    "VEN", "COL", "GUY", "SUR", "ECU", "PER", "BOL", "BRA", "PRY", "URY", "CHL", "ARG",
}
TINY_AMERICAS = {"ATG", "BRB", "DMA", "GRD", "KNA", "LCA", "VCT"}
EN_OVERRIDES = {
    "United States of America": "United States",
    "Dominican Rep.": "Dominican Republic",
    "St. Vin. and Gren.": "Saint Vincent and the Grenadines",
    "Antigua and Barb.": "Antigua and Barbuda",
    "St. Kitts and Nevis": "Saint Kitts and Nevis",
}

# river id -> (english, polish, [Natural Earth segment names])
RIVERS = {
    "amazon": ("Amazon", "Amazonka", ["Amazonas"]),
    "mississippi": ("Mississippi", "Missisipi", ["Mississippi"]),
    "missouri": ("Missouri", "Missouri", ["Missouri"]),
    "mackenzie": ("Mackenzie", "Mackenzie", ["Mackenzie"]),
    "yukon": ("Yukon", "Jukon", ["Yukon"]),
    "st-lawrence": ("St. Lawrence", "Świętego Wawrzyńca", ["St. Lawrence"]),
    "orinoco": ("Orinoco", "Orinoko", ["Orinoco"]),
    "parana": ("Paraná", "Paraná", ["Paraná"]),
    "sao-francisco": ("São Francisco", "São Francisco", ["São  Francisco"]),
    "magdalena": ("Magdalena", "Magdalena", ["Magdalena"]),
    "uruguay": ("Uruguay", "Urugwaj", ["Uruguay"]),
    "madeira": ("Madeira", "Madeira", ["Madeira"]),
    "tocantins": ("Tocantins", "Tocantins", ["Tocantins"]),
    "xingu": ("Xingu", "Xingu", ["Xingu"]),
    "purus": ("Purús", "Purus", ["Purús"]),
    "ucayali": ("Ucayali", "Ukayali", ["Ucayali"]),
    "maranon": ("Marañón", "Marañón", ["Marañón"]),
    "putumayo": ("Putumayo", "Putumayo", ["Putumayo"]),
    "churchill": ("Churchill", "Churchill", ["Churchill"]),
    "saskatchewan": ("Saskatchewan", "Saskatchewan", ["Saskatchewan", "North Saskatchewan", "South Saskatchewan"]),
    "columbia": ("Columbia", "Kolumbia", ["Columbia"]),
    "ohio": ("Ohio", "Ohio", ["Ohio"]),
    "tennessee": ("Tennessee", "Tennessee", ["Tennessee"]),
    "hudson": ("Hudson", "Hudson", ["Hudson"]),
    "snake": ("Snake", "Snake", ["Snake"]),
    "arkansas": ("Arkansas", "Arkansas", ["Arkansas"]),
    "fraser": ("Fraser", "Fraser", ["Fraser"]),
    "peace": ("Peace", "Peace", ["Peace"]),
    "nelson": ("Nelson", "Nelson", ["Nelson"]),
    "cauca": ("Cauca", "Cauca", ["Cauca"]),
    "usumacinta": ("Usumacinta", "Usumacinta", ["Usumacinta"]),
    "pilcomayo": ("Pilcomayo", "Pilcomayo", ["Pilcomayo"]),
}

# lake id -> (english, polish, [Natural Earth names])
LAKES = {
    "superior": ("Lake Superior", "Jezioro Górne", ["Lake Superior"]),
    "michigan": ("Lake Michigan", "Jezioro Michigan", ["Lake Michigan"]),
    "huron": ("Lake Huron", "Jezioro Huron", ["Lake Huron"]),
    "erie": ("Lake Erie", "Jezioro Erie", ["Lake Erie"]),
    "ontario": ("Lake Ontario", "Jezioro Ontario", ["Lake Ontario"]),
    "great-slave": ("Great Slave Lake", "Wielkie Jezioro Niewolnicze", ["Great Slave Lake"]),
    "great-bear": ("Great Bear Lake", "Wielkie Jezioro Niedźwiedzie", ["Great Bear Lake"]),
    "winnipeg": ("Lake Winnipeg", "Jezioro Winnipeg", ["Lake Winnipeg"]),
    "athabasca": ("Lake Athabasca", "Jezioro Athabasca", ["Lake Athabasca"]),
    "titicaca": ("Lake Titicaca", "Jezioro Titicaca", ["Lago Titicaca"]),
    "nicaragua": ("Lake Nicaragua", "Jezioro Nikaragua", ["Lago de Nicaragua"]),
    "great-salt": ("Great Salt Lake", "Wielkie Słone Jezioro", ["Great Salt Lake"]),
    "okeechobee": ("Lake Okeechobee", "Jezioro Okeechobee", ["Lake Okeechobee"]),
    "champlain": ("Lake Champlain", "Jezioro Champlain", ["Lake Champlain"]),
    "reindeer": ("Reindeer Lake", "Jezioro Reniferowe", ["Reindeer Lake"]),
    "mead": ("Lake Mead", "Jezioro Mead", ["Lake Mead"]),
}

# sea id -> (english, polish, [Natural Earth names], kind)
SEAS = {
    "atlantic": ("Atlantic Ocean", "Ocean Atlantycki", ["North Atlantic Ocean", "South Atlantic Ocean"], "ocean"),
    "pacific": ("Pacific Ocean", "Ocean Spokojny", ["North Pacific Ocean", "South Pacific Ocean"], "ocean"),
    "caribbean": ("Caribbean Sea", "Morze Karaibskie", ["Caribbean Sea"], "sea"),
    "sargasso": ("Sargasso Sea", "Morze Sargassowe", ["Sargasso Sea"], "sea"),
    "labrador-sea": ("Labrador Sea", "Morze Labrador", ["Labrador Sea"], "sea"),
    "bering-sea": ("Bering Sea", "Morze Beringa", ["Bering Sea"], "sea"),
    "gulf-of-mexico": ("Gulf of Mexico", "Zatoka Meksykańska", ["Gulf of Mexico"], "gulf"),
    "gulf-of-california": ("Gulf of California", "Zatoka Kalifornijska", ["Golfo de California"], "gulf"),
    "gulf-of-alaska": ("Gulf of Alaska", "Zatoka Alaska", ["Gulf of Alaska"], "gulf"),
    "gulf-of-honduras": ("Gulf of Honduras", "Zatoka Hondurańska", ["Gulf of Honduras"], "gulf"),
    "gulf-of-st-lawrence": ("Gulf of Saint Lawrence", "Zatoka Świętego Wawrzyńca", ["Gulf of Saint Lawrence"], "gulf"),
    "hudson-bay": ("Hudson Bay", "Zatoka Hudsona", ["Hudson Bay"], "gulf"),
    "james-bay": ("James Bay", "Zatoka Jamesa", ["James Bay"], "gulf"),
    "baffin-bay": ("Baffin Bay", "Zatoka Baffina", ["Baffin Bay"], "gulf"),
    "bay-of-fundy": ("Bay of Fundy", "Zatoka Fundy", ["Bay of Fundy"], "gulf"),
    "davis-strait": ("Davis Strait", "Cieśnina Davisa", ["Davis Strait"], "strait"),
    "strait-of-magellan": ("Strait of Magellan", "Cieśnina Magellana", ["Estrecho de Magellanes"], "strait"),
    "rio-de-la-plata": ("Río de la Plata", "Río de la Plata", ["Río de la Plata"], "gulf"),
}

# id -> (english, polish, [Natural Earth names], kind)
RANGES = {
    "rockies": ("Rocky Mountains", "Góry Skaliste", ["ROCKY MOUNTAINS"], "range"),
    "andes": ("Andes", "Andy", ["ANDES"], "range"),
    "appalachians": ("Appalachian Mountains", "Appalachy", ["APPALACHIAN MTS."], "range"),
    "sierra-nevada": ("Sierra Nevada", "Sierra Nevada", ["SIERRA NEVADA"], "range"),
    "sierra-madre-occidental": ("Sierra Madre Occidental", "Sierra Madre Occidental", ["SIERRA MADRE OCCIDENTAL"], "range"),
    "sierra-madre-oriental": ("Sierra Madre Oriental", "Sierra Madre Oriental", ["SIERRA MADRE ORIENTAL"], "range"),
    "coast-mountains": ("Coast Mountains", "Góry Nadbrzeżne", ["COAST MOUNTAINS"], "range"),
    "brooks-range": ("Brooks Range", "Brooks Range", ["BROOKS RANGE"], "range"),
    "alaska-range": ("Alaska Range", "Alaska Range", ["ALASKA RANGE"], "range"),
    "cascade-range": ("Cascade Range", "Cascade Range", ["CASCADE RANGE"], "range"),
    "serra-do-mar": ("Serra do Mar", "Serra do Mar", ["Serra do Mar"], "range"),
    "guiana-highlands": ("Guiana Highlands", "Wyżyna Gujańska", ["GUIANA HIGHLANDS"], "range"),
    "cordillera-real": ("Cordillera Real", "Kordyliera Real", ["CORDILLERA  REAL"], "range"),
}

# peak id -> (english, polish, Natural Earth name)
PEAKS = {
    "denali": ("Denali (Mount McKinley)", "Denali (Mount McKinley)", "Denali"),
    "logan": ("Mount Logan", "Góra Logan", "Mount Logan"),
    "orizaba": ("Pico de Orizaba", "Pico de Orizaba", "Pico de Orizaba"),
    "popocatepetl": ("Popocatépetl", "Popocatépetl", "Volcán Popocatépetl"),
    "aconcagua": ("Aconcagua", "Aconcagua", "Cerro Aconcagua"),
    "huascaran": ("Huascarán", "Huascarán", "Nevado Huascarán"),
    "chimborazo": ("Chimborazo", "Chimborazo", "Chimborazo"),
    "tupungato": ("Tupungato", "Tupungato", "Cerro Tupungato"),
    "ojos-del-salado": ("Ojos del Salado", "Ojos del Salado", "Nevado Ojos del Salado"),
    "illimani": ("Illimani", "Illimani", "Nevado Illimani"),
    "bolivar": ("Pico Bolívar", "Pico Bolívar", "Pico Bolívar"),
    "cristobal-colon": ("Pico Cristóbal Colón", "Pico Cristóbal Colón", "Pico Cristóbal Colón"),
    "ruiz": ("Nevado del Ruiz", "Nevado del Ruiz", "Nevado del Ruiz"),
    "neblina": ("Pico da Neblina", "Pico da Neblina", "Pico da Neblina"),
    "roraima": ("Mount Roraima", "Roraima", "Mount Roraima"),
    "tajumulco": ("Tajumulco", "Tajumulco", "Volcán Tajumulco"),
    "chirripo": ("Cerro Chirripó", "Cerro Chirripó", "Cerro Chirripó"),
    "duarte": ("Pico Duarte", "Pico Duarte", "Pico Duarte"),
    "blue-mountain": ("Blue Mountain Peak", "Blue Mountain Peak", "Blue Mountain Peak"),
    "whitney": ("Mount Whitney", "Mount Whitney", "Mount Whitney"),
    "rainier": ("Mount Rainier", "Mount Rainier", "Mount Rainier"),
    "elbert": ("Mount Elbert", "Mount Elbert", "Mount Elbert"),
    "robson": ("Mount Robson", "Mount Robson", "Mount Robson"),
    "shasta": ("Mount Shasta", "Mount Shasta", "Mount Shasta"),
    "mitchell": ("Mount Mitchell", "Mount Mitchell", "Mount Mitchell"),
}

# id -> (english, polish, [Natural Earth names], kind)
REGIONS = {
    "great-plains": ("Great Plains", "Wielkie Równiny", ["GREAT PLAINS"], "plain"),
    "great-basin": ("Great Basin", "Wielka Kotlina", ["GREAT BASIN"], "basin"),
    "amazon-basin": ("Amazon Basin", "Dorzecze Amazonki", ["AMAZON BASIN"], "basin"),
    "canadian-shield": ("Canadian Shield", "Tarcza Kanadyjska", ["CANADIAN SHIELD"], "plateau"),
    "altiplano": ("Altiplano", "Altiplano", ["ALTIPLANO"], "plateau"),
    "patagonia": ("Patagonia", "Patagonia", ["PATAGONIA"], "plain"),
    "pampas": ("Pampas", "Pampa", ["PAMPAS"], "plain"),
    "gran-chaco": ("Gran Chaco", "Gran Chaco", ["GRAN CHACO"], "plain"),
    "llanos": ("Llanos", "Llanos", ["LLANOS"], "plain"),
    "caatinga": ("Caatinga", "Caatinga", ["CAATINGAS"], "plain"),
    "pantanal": ("Pantanal", "Pantanal", ["PANTANAL"], "wetland"),
    "atacama": ("Atacama Desert", "Pustynia Atakama", ["DESIERTO DE ATACAMA"], "desert"),
    "chihuahuan": ("Chihuahuan Desert", "Pustynia Chihuahua", ["CHIHUAHUAN DESERT"], "desert"),
    "sonoran": ("Sonoran Desert", "Pustynia Sonora", ["SONORAN DESERT"], "desert"),
    "florida": ("Florida Peninsula", "Półwysep Florydzki", ["FLORIDA"], "peninsula"),
    "yucatan": ("Yucatán Peninsula", "Półwysep Jukatan", ["PEN. DE YUCATÁN"], "peninsula"),
    "baja-california": ("Baja California", "Baja Kalifornia", ["BAJA CALIFORNIA"], "peninsula"),
    "labrador": ("Labrador", "Labrador", ["LABRADOR"], "plateau"),
    "greater-antilles": ("Greater Antilles", "Wielkie Antyle", ["GREATER ANTILLES"], "island"),
    "lesser-antilles": ("Lesser Antilles", "Małe Antyle", ["LESSER ANTILLES"], "island"),
    "bahamas": ("Bahamas", "Bahamy", ["BAHAMA ISLANDS"], "island"),
    "tierra-del-fuego": ("Tierra del Fuego", "Ziemia Ognista", ["TIERRA DEL FUEGO"], "island"),
}


def check_geometries(path):
    """The app reads a bounding box from every feature, so an empty shape would break loading."""
    with open(path, encoding="utf-8") as fh:
        feats = json.load(fh)["features"]
    empty = [f["properties"].get("en") for f in feats if not f.get("geometry")]
    if empty:
        raise SystemExit("%s: features without geometry (simplified away?): %s" % (path, empty))


def main():
    ne_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".natural-earth")
    os.makedirs(ne_dir, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp()

    # --- countries -----------------------------------------------------------
    countries, context = {}, []
    for f in load(ne_dir, "ne_50m_admin_0_countries"):
        p = f["properties"]
        if p["ADM0_A3"] not in COUNTRIES:
            context.append({"type": "Feature", "properties": {}, "geometry": f["geometry"]})
            continue
        countries.setdefault(p["ADM0_A3"], {"geoms": [], "p": p})["geoms"].append(f["geometry"])
    feats = []
    for fid, e in countries.items():
        p = e["p"]
        geom = merge_geoms(e["geoms"])
        en = EN_OVERRIDES.get(p["NAME"], p["NAME"])
        feats.append(feature(fid, en, p["NAME_PL"], "countries", "country", geom,
                             area=round(geom_area(geom)), tiny=fid in TINY_AMERICAS, mc=p["MAPCOLOR7"],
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
        if not any(in_bbox(pt, AMERICAS_BBOX) for pt in all_coords(g)):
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

    # --- lakes and seas -------------------------------------------------------
    lakes = collect(load(ne_dir, "ne_50m_lakes"), LAKES, "name", "lakes", "lake")
    raw = os.path.join(tmp, "lakes.json")
    write_raw(raw, lakes)
    finish_polygons(raw, os.path.join(OUT, "lakes.geojson"), "40%")

    seas = collect(load(ne_dir, "ne_10m_geography_marine_polys"), SEAS, "name", "seas", "sea")
    raw = os.path.join(tmp, "seas.json")
    write_raw(raw, seas)
    finish_polygons(raw, os.path.join(OUT, "seas.geojson"), "8%", clip=VIEW_BBOX)

    # --- mountains and regions ------------------------------------------------
    regions_src = load(ne_dir, "ne_50m_geography_regions_polys")
    americas_only = lambda p: p["REGION"] in ("North America", "South America")
    ranges = collect(regions_src, RANGES, "NAME", "mountains", "range", americas_only)
    raw = os.path.join(tmp, "ranges.json")
    write_raw(raw, ranges)
    finish_polygons(raw, os.path.join(OUT, "ranges.geojson"), "15%")

    regions = collect(regions_src, REGIONS, "NAME", "regions", "region", americas_only)
    raw = os.path.join(tmp, "regions.json")
    write_raw(raw, regions)
    finish_polygons(raw, os.path.join(OUT, "regions.geojson"), "10%")

    # --- peaks ----------------------------------------------------------------
    by_name = {f["properties"]["name"]: f for f in load(ne_dir, "ne_10m_geography_regions_elevation_points")}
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

    for name in ("countries", "rivers", "lakes", "seas", "ranges", "regions", "peaks"):
        check_geometries(os.path.join(OUT, name + ".geojson"))

    print("done ->", OUT)


if __name__ == "__main__":
    main()
