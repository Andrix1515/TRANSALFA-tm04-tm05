from __future__ import annotations

import json
import math
import os
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from .schemas import ConfidenceLevel, DirectionCode, GeoStop, GeocodingCandidate, RouteCode
from .seed_routes import get_stop_context

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CACHE_DIR = DATA_DIR / "geo_cache"
NOMINATIM_CACHE_FILE = CACHE_DIR / "nominatim_cache.json"

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = os.environ.get("TRANSALFA_NOMINATIM_USER_AGENT", "").strip()

# Huancayo + metropolitan corridor (Paccha/El Tambo north to Viques south)
HUANCAYO_VIEWBOX = "-75.36,-11.95,-75.08,-12.26"
HUANCAYO_BOUNDS = (-12.26, -11.95, -75.36, -75.08)  # min_lat, max_lat, min_lng, max_lng

_RATE_LOCK = threading.Lock()
_LAST_REQUEST_TS = 0.0
_MIN_INTERVAL_SEC = 1.15


def _norm(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text.lower().strip())
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(math.sqrt(min(1.0, a)))


def is_in_huancayo_area(lat: float, lng: float) -> bool:
    min_lat, max_lat, min_lng, max_lng = HUANCAYO_BOUNDS
    return min_lat <= lat <= max_lat and min_lng <= lng <= max_lng


class NominatimClient:
    def __init__(self, cache_path: Path = NOMINATIM_CACHE_FILE, allow_network: bool = True):
        self.cache_path = cache_path
        self.allow_network = allow_network
        self._lock = threading.Lock()
        self._cache: dict[str, list[dict[str, Any]]] = self._load_cache()

    def _load_cache(self) -> dict[str, list[dict[str, Any]]]:
        if not self.cache_path.exists():
            return {}
        data = json.loads(self.cache_path.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise ValueError(f"La caché Nominatim debe contener un objeto: {self.cache_path}")
        return data

    def _save_cache(self) -> None:
        self.cache_path.parent.mkdir(parents=True, exist_ok=True)
        self.cache_path.write_text(
            json.dumps(self._cache, ensure_ascii=False), encoding="utf-8"
        )

    def search(self, query: str, with_geojson: bool = False, limit: int = 5) -> list[dict[str, Any]]:
        key = f"{'gj' if with_geojson else 'pt'}|{limit}|{_norm(query)}"
        with self._lock:
            if key in self._cache:
                return self._cache[key]

        if not self.allow_network:
            return []
        if not USER_AGENT:
            raise RuntimeError(
                "Configura TRANSALFA_NOMINATIM_USER_AGENT con el nombre de la aplicación y un contacto válido antes de consultar Nominatim."
            )

        global _LAST_REQUEST_TS
        with _RATE_LOCK:
            now = time.monotonic()
            wait = _MIN_INTERVAL_SEC - (now - _LAST_REQUEST_TS)
            if wait > 0:
                time.sleep(wait)
            params = {
                "q": query,
                "format": "jsonv2",
                "addressdetails": 1,
                "limit": limit,
                "viewbox": HUANCAYO_VIEWBOX,
                "bounded": 1,
                "countrycodes": "pe",
            }
            if with_geojson:
                params["polygon_geojson"] = 1
            url = f"{NOMINATIM_URL}?{urllib.parse.urlencode(params)}"
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            try:
                with urllib.request.urlopen(req, timeout=20) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
                _LAST_REQUEST_TS = time.monotonic()
                raise RuntimeError(f"No fue posible consultar Nominatim: {error}") from error
            _LAST_REQUEST_TS = time.monotonic()

        with self._lock:
            self._cache[key] = data
            self._save_cache()
        return data


def _extract_linestrings(geojson: dict[str, Any] | None) -> list[list[tuple[float, float]]]:
    if not geojson or not isinstance(geojson, dict):
        return []
    gtype = geojson.get("type")
    coords = geojson.get("coordinates")
    if not coords:
        return []
    if gtype == "LineString":
        return [[(float(c[1]), float(c[0])) for c in coords if len(c) >= 2]]
    if gtype == "MultiLineString":
        return [[(float(c[1]), float(c[0])) for c in line if len(c) >= 2] for line in coords]
    return []


def _point_to_segment_dist_m(
    px: float, py: float, ax: float, ay: float, bx: float, by: float
) -> tuple[float, float, float]:
    # Local equirectangular projection near Huancayo (-12.07 lat)
    cos_lat = math.cos(math.radians(-12.07))
    mx = 111320.0 * cos_lat
    my = 110574.0
    pax, pay = (px - ax) * mx, (py - ay) * my
    bax, bay = (bx - ax) * mx, (by - ay) * my
    denom = bax * bax + bay * bay
    t = 0.0 if denom < 1e-12 else max(0.0, min(1.0, (pax * bax + pay * bay) / denom))
    cx = ax + t * (bx - ax)
    cy = ay + t * (by - ay)
    dx = (px - cx) * mx
    dy = (py - cy) * my
    return math.hypot(dx, dy), cx, cy


def _segments_intersect(
    a1: tuple[float, float],
    a2: tuple[float, float],
    b1: tuple[float, float],
    b2: tuple[float, float],
) -> Optional[tuple[float, float]]:
    # a1=(lat,lng), a2=(lat,lng)
    x1, y1 = a1[1], a1[0]
    x2, y2 = a2[1], a2[0]
    x3, y3 = b1[1], b1[0]
    x4, y4 = b2[1], b2[0]
    denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if abs(denom) < 1e-12:
        return None
    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom
    u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom
    if 0.0 <= t <= 1.0 and 0.0 <= u <= 1.0:
        lat = y1 + t * (y2 - y1)
        lng = x1 + t * (x2 - x1)
        return (lat, lng)
    return None


def _find_road_intersection(
    lines_a: list[list[tuple[float, float]]],
    lines_b: list[list[tuple[float, float]]],
    max_gap_m: float = 65.0,
) -> Optional[tuple[float, float, float]]:
    # 1. Exact geometric intersection between any two segments
    for la in lines_a:
        for lb in lines_b:
            for i in range(len(la) - 1):
                for j in range(len(lb) - 1):
                    hit = _segments_intersect(la[i], la[i + 1], lb[j], lb[j + 1])
                    if hit is not None:
                        return (hit[0], hit[1], 0.0)

    # 2. Otherwise closest approach within max_gap_m
    best_dist = float("inf")
    best_pt: Optional[tuple[float, float]] = None
    for la in lines_a:
        for lb in lines_b:
            for pa in la:
                for j in range(len(lb) - 1):
                    d_m, clat, clng = _point_to_segment_dist_m(
                        pa[0], pa[1], lb[j][0], lb[j][1], lb[j + 1][0], lb[j + 1][1]
                    )
                    if d_m < best_dist:
                        best_dist = d_m
                        best_pt = ((pa[0] + clat) / 2.0, (pa[1] + clng) / 2.0)
            for pb in lb:
                for i in range(len(la) - 1):
                    d_m, clat, clng = _point_to_segment_dist_m(
                        pb[0], pb[1], la[i][0], la[i][1], la[i + 1][0], la[i + 1][1]
                    )
                    if d_m < best_dist:
                        best_dist = d_m
                        best_pt = ((pb[0] + clat) / 2.0, (pb[1] + clng) / 2.0)

    if best_pt is not None and best_dist <= max_gap_m:
        return (best_pt[0], best_pt[1], best_dist)
    return None


def _get_street_lines(client: NominatimClient, street_name: str, district: str) -> list[list[tuple[float, float]]]:
    lines: list[list[tuple[float, float]]] = []
    # Try district-scoped then Huancayo-wide
    queries = [f"{street_name}, {district}, Huancayo, Peru"]
    if district != "Huancayo":
        queries.append(f"{street_name}, Huancayo, Peru")
    for q in queries:
        results = client.search(q, with_geojson=True, limit=5)
        for res in results:
            if res.get("class") == "highway" or res.get("category") == "highway":
                lines.extend(_extract_linestrings(res.get("geojson")))
        if lines:
            break
    return lines


def _score_candidate(
    cand: GeocodingCandidate,
    stop_name: str,
    expected_district: str,
    corridor: str,
    prev_coord: Optional[tuple[float, float]],
    next_coord: Optional[tuple[float, float]],
) -> float:
    score = 0.0
    if not is_in_huancayo_area(cand.lat, cand.lng):
        return -1000.0

    dn = _norm(cand.displayName)
    sn = _norm(stop_name)
    ed = _norm(expected_district)
    cn = _norm(corridor)

    if "interseccion vial" in _norm(cand.source):
        score += 45.0

    # Name / token match
    tokens = [t for t in sn.replace("/", " ").split() if len(t) >= 3]
    matched_tokens = sum(1 for t in tokens if t in dn)
    score += matched_tokens * 12.0

    # District match
    if ed:
        for d_part in [p.strip() for p in ed.split("/")]:
            if d_part and d_part in dn:
                score += 18.0
                break

    # Corridor street presence in address
    for part in cn.split("/"):
        clean_p = part.replace("avenida", "").replace("jiron", "").replace("calle", "").strip()
        if len(clean_p) >= 4 and clean_p in dn:
            score += 14.0

    # Prefer specific places/POIs/bus_stops over generic highways when stop is a landmark
    if cand.category in ("amenity", "leisure", "place", "landuse", "shop", "public_transport", "tourism"):
        score += 10.0

    # Neighbor proximity continuity (crucial for disambiguating repeated names like Paccha / Progreso)
    if prev_coord is not None:
        d_prev = haversine_km(cand.lat, cand.lng, prev_coord[0], prev_coord[1])
        if d_prev <= 1.2:
            score += 32.0
        elif d_prev <= 2.8:
            score += 20.0
        elif d_prev <= 5.0:
            score += 8.0
        elif d_prev > 9.0:
            score -= 30.0

    if next_coord is not None:
        d_next = haversine_km(cand.lat, cand.lng, next_coord[0], next_coord[1])
        if d_next <= 1.2:
            score += 32.0
        elif d_next <= 2.8:
            score += 20.0
        elif d_next <= 5.0:
            score += 8.0
        elif d_next > 9.0:
            score -= 30.0

    if prev_coord is not None and next_coord is not None:
        # Reward lying roughly between prev and next
        d_pn = haversine_km(prev_coord[0], prev_coord[1], next_coord[0], next_coord[1])
        d_via = haversine_km(prev_coord[0], prev_coord[1], cand.lat, cand.lng) + haversine_km(
            cand.lat, cand.lng, next_coord[0], next_coord[1]
        )
        if d_via <= max(1.2, d_pn * 1.65):
            score += 20.0

    return round(score, 2)


def _confidence_from_score(score: float, is_intersection: bool) -> ConfidenceLevel:
    if is_intersection and score >= 45.0:
        return "alta"
    if score >= 52.0:
        return "alta"
    if score >= 28.0:
        return "media"
    if score >= 10.0:
        return "baja"
    return "ninguna"


def collect_candidates_for_stop(
    client: NominatimClient,
    route_id: RouteCode,
    direction: DirectionCode,
    order: int,
    name: str,
) -> list[GeocodingCandidate]:
    ctx = get_stop_context(route_id, direction, order, name)
    raw_candidates: list[GeocodingCandidate] = []
    seen_coords: set[tuple[int, int]] = set()

    def add_cand(c: GeocodingCandidate) -> None:
        if not is_in_huancayo_area(c.lat, c.lng):
            return
        key = (round(c.lat * 5000), round(c.lng * 5000))
        if key in seen_coords:
            return
        seen_coords.add(key)
        raw_candidates.append(c)

    # 1. Try geometric street intersection via Nominatim GeoJSON when cross_street & corridor exist
    if ctx.cross_street:
        corridor_parts = [p.strip() for p in ctx.corridor.split("/") if p.strip()]
        cross_lines = _get_street_lines(client, ctx.cross_street, ctx.district)
        if cross_lines:
            for c_street in corridor_parts:
                corr_lines = _get_street_lines(client, c_street, ctx.district)
                if not corr_lines:
                    continue
                hit = _find_road_intersection(corr_lines, cross_lines)
                if hit is not None:
                    lat, lng, gap_m = hit
                    add_cand(
                        GeocodingCandidate(
                            lat=round(lat, 6),
                            lng=round(lng, 6),
                            displayName=f"Intersección {c_street} y {ctx.cross_street}, {ctx.district}, Huancayo",
                            source=f"OpenStreetMap Nominatim (intersección vial, sep. {gap_m:.1f} m)",
                            category="intersection",
                            district=ctx.district,
                            score=0.0,
                        )
                    )
                    break

    # 2. Direct Nominatim search queries
    for q in ctx.queries:
        results = client.search(q, with_geojson=False, limit=5)
        for item in results:
            try:
                lat = float(item["lat"])
                lng = float(item["lon"])
            except (KeyError, TypeError, ValueError):
                continue
            addr = item.get("address") or {}
            district = (
                addr.get("city_district")
                or addr.get("suburb")
                or addr.get("town")
                or addr.get("village")
                or addr.get("municipality")
                or ""
            )
            add_cand(
                GeocodingCandidate(
                    lat=round(lat, 6),
                    lng=round(lng, 6),
                    displayName=item.get("display_name", name),
                    source="OpenStreetMap Nominatim",
                    category=item.get("category") or item.get("class"),
                    district=district or None,
                    score=0.0,
                )
            )

    return raw_candidates


def geocode_stop_sequence(
    client: NominatimClient,
    route_id: RouteCode,
    direction: DirectionCode,
    stop_names: list[str],
    existing_stops: Optional[dict[str, GeoStop]] = None,
    preserve_validated: bool = True,
    force_missing_only: bool = False,
) -> list[GeoStop]:
    now_iso = datetime.now(timezone.utc).isoformat()
    stops: list[GeoStop] = []

    # Pass 1: Build base stops and gather Nominatim candidates
    raw_cands_by_idx: list[list[GeocodingCandidate]] = []
    for idx, name in enumerate(stop_names, start=1):
        stop_id = f"{route_id.lower()}-{direction}-{idx:02d}"
        ctx = get_stop_context(route_id, direction, idx, name)
        prev_existing = existing_stops.get(stop_id) if existing_stops else None

        if (
            prev_existing is not None
            and preserve_validated
            and prev_existing.status in ("revisado", "validado")
            and prev_existing.lat is not None
            and prev_existing.lng is not None
        ):
            stops.append(prev_existing.model_copy(update={"order": idx}))
            raw_cands_by_idx.append(prev_existing.candidates)
            continue

        if (
            prev_existing is not None
            and force_missing_only
            and prev_existing.lat is not None
            and prev_existing.lng is not None
        ):
            stops.append(prev_existing.model_copy(update={"order": idx}))
            raw_cands_by_idx.append(prev_existing.candidates)
            continue

        cands = collect_candidates_for_stop(client, route_id, direction, idx, name)
        raw_cands_by_idx.append(cands)
        stops.append(
            GeoStop(
                id=stop_id,
                routeId=route_id,
                direction=direction,
                order=idx,
                name=name,
                reference=ctx.corridor,
                expectedDistrict=ctx.district,
                itineraryHint=ctx.corridor,
                status="pendiente",
                confidence="ninguna",
                candidates=cands[:5],
                updatedAt=now_iso,
            )
        )

    # Iterative disambiguation pass (3 iterations so neighbor anchors propagate)
    for _pass in range(3):
        for i, stop in enumerate(stops):
            if preserve_validated and stop.status in ("revisado", "validado"):
                continue
            cands = raw_cands_by_idx[i]
            if not cands:
                continue

            # Nearest resolved neighbors before & after
            prev_coord = None
            for p in range(i - 1, -1, -1):
                if stops[p].lat is not None and stops[p].lng is not None:
                    prev_coord = (stops[p].lat, stops[p].lng)
                    break
            next_coord = None
            for n in range(i + 1, len(stops)):
                if stops[n].lat is not None and stops[n].lng is not None:
                    next_coord = (stops[n].lat, stops[n].lng)
                    break

            scored: list[GeocodingCandidate] = []
            for c in cands:
                s = _score_candidate(
                    c,
                    stop.name,
                    stop.expectedDistrict,
                    stop.itineraryHint,
                    prev_coord,
                    next_coord,
                )
                scored.append(c.model_copy(update={"score": s}))
            scored.sort(key=lambda x: x.score, reverse=True)
            best = scored[0]

            # Accept only if score passes threshold (avoid forcing low-relevance garbage)
            is_intersection = "interseccion vial" in _norm(best.source)
            conf = _confidence_from_score(best.score, is_intersection)
            if best.score >= 16.0:
                stops[i] = stop.model_copy(
                    update={
                        "lat": best.lat,
                        "lng": best.lng,
                        "address": best.displayName,
                        "source": best.source,
                        "confidence": conf,
                        "status": "geocodificado_automaticamente",
                        "candidates": scored[:5],
                        "notes": (
                            "Ubicación preliminar obtenida de OpenStreetMap; pendiente de revisión o validación."
                        ),
                    }
                )
            else:
                stops[i] = stop.model_copy(
                    update={
                        "lat": None,
                        "lng": None,
                        "address": "",
                        "source": "",
                        "confidence": "ninguna",
                        "status": "pendiente",
                        "candidates": scored[:5],
                        "notes": (
                            "Sin coincidencia fiable en Nominatim/OSM dentro del corredor; revisar manualmente en el editor."
                        ),
                    }
                )

    return stops
