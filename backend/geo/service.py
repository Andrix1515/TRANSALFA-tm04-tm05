from __future__ import annotations

import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from uuid import uuid4

from .geocoder import (
    NominatimClient,
    _score_candidate,
    collect_candidates_for_stop,
    haversine_km,
    is_in_huancayo_area,
)
from .schemas import (
    DirectionCode,
    DirectionMetrics,
    GeoDiagnosticIssue,
    GeoSegment,
    GeoStop,
    GeographicRouteData,
    GeographicRoutesResponse,
    RouteCode,
    RouteDirectionData,
    StopCreatePayload,
    StopUpdatePayload,
)
from .seed_routes import (
    PROVENANCE_SOURCES,
    REFERENCE_DISCLAIMER,
    TM04_IDA_STOPS,
    TM04_ITINERARY_IDA,
    TM04_ITINERARY_VUELTA,
    TM04_VUELTA_STOPS,
    TM05_IDA_STOPS,
    TM05_ITINERARY_IDA,
    TM05_ITINERARY_VUELTA,
    TM05_VUELTA_STOPS,
    get_stop_context,
)

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "geographic_routes.json"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"
ROUTE_LOCK = threading.RLock()
OSRM_RATE_LOCK = threading.Lock()
OSRM_MIN_INTERVAL_SEC = 1.0
LAST_OSRM_REQUEST_TS = 0.0
NOMINATIM = NominatimClient()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _make_direction(
    route_id: RouteCode,
    direction: DirectionCode,
    names: list[str],
    itinerary: str,
    historical_km: Optional[float] = None,
) -> RouteDirectionData:
    stops: list[GeoStop] = []
    for order, name in enumerate(names, start=1):
        context = get_stop_context(route_id, direction, order, name)
        stops.append(
            GeoStop(
                id=f"{route_id.lower()}-{direction}-{order:02d}-{uuid4().hex[:8]}",
                routeId=route_id,
                direction=direction,
                order=order,
                name=name,
                reference=context.corridor,
                expectedDistrict=context.district,
                itineraryHint=context.corridor,
            )
        )
    segments = [_make_segment(route_id, direction, a, b) for a, b in zip(stops, stops[1:])]
    direction_data = RouteDirectionData(
        direction=direction,
        label="Ida" if direction == "ida" else "Vuelta",
        itineraryText=itinerary,
        itineraryStreets=[part.strip() for part in itinerary.split("→") if part.strip()],
        historicalReferenceKm=historical_km,
        stops=stops,
        segments=segments,
        metrics=_metrics(stops, segments),
    )
    _refresh_direction(direction_data)
    return direction_data


def _make_segment(
    route_id: RouteCode, direction: DirectionCode, start: GeoStop, end: GeoStop
) -> GeoSegment:
    return GeoSegment(
        id=f"{start.id}--{end.id}",
        routeId=route_id,
        direction=direction,
        fromStopId=start.id,
        toStopId=end.id,
        fromOrder=start.order,
        toOrder=end.order,
    )


def _metrics(stops: list[GeoStop], segments: list[GeoSegment]) -> DirectionMetrics:
    return DirectionMetrics(
        totalStops=len(stops),
        pendingStops=sum(stop.status == "pendiente" for stop in stops),
        autoGeocodedStops=sum(stop.status == "geocodificado_automaticamente" for stop in stops),
        reviewedStops=sum(stop.status == "revisado" for stop in stops),
        validatedStops=sum(stop.status == "validado" for stop in stops),
        totalSegments=len(segments),
        reconstructedSegments=sum(segment.geometry is not None for segment in segments),
        pendingSegments=sum(segment.status == "pendiente" for segment in segments),
        issueSegments=sum(
            segment.status in ("discrepancia_itinerario", "salto_excesivo", "desconectado")
            for segment in segments
        ),
        reconstructedDistanceKm=round(
            sum(segment.distanceKm or 0.0 for segment in segments), 3
        ),
    )


def _seed_routes() -> dict[str, GeographicRouteData]:
    route_data = [
        GeographicRouteData(
            id="TM-04",
            code="TM-04",
            previousCode="TM-11",
            nickname="A",
            name="Paccha — Viques",
            origin="Plaza Principal de Paccha",
            destination="Plaza Principal de Viques",
            city="Huancayo, Junín, Perú",
            operator="Alfa S.A. (TRANSALFA)",
            color="#38bdf8",
            vueltaColor="#c084fc",
            modeledRoundTripKm=46.0,
            historicalScheduleNote="La distancia de 46 km es del modelo matemático; no es una medición cartográfica.",
            validationState="en_revision",
            ida=_make_direction("TM-04", "ida", TM04_IDA_STOPS, TM04_ITINERARY_IDA),
            vuelta=_make_direction(
                "TM-04", "vuelta", TM04_VUELTA_STOPS, TM04_ITINERARY_VUELTA
            ),
        ),
        GeographicRouteData(
            id="TM-05",
            code="TM-05",
            previousCode="TM-12",
            nickname="B",
            name="La Victoria — Huari",
            origin="La Victoria, intersección de Av. Bolívar y Jr. Arequipa",
            destination="Av. General Córdova, Huari",
            city="Huancayo, Junín, Perú",
            operator="Alfa S.A. (TRANSALFA)",
            color="#fb923c",
            vueltaColor="#f472b6",
            modeledRoundTripKm=26.0,
            historicalScheduleNote=(
                "El anexo técnico registra aproximadamente 12,33 km de ida y 12,26 km de vuelta "
                "(referencia histórica, no certificada actualmente). La distancia de 26 km del "
                "modelo matemático se mantiene independiente."
            ),
            validationState="en_revision",
            ida=_make_direction("TM-05", "ida", TM05_IDA_STOPS, TM05_ITINERARY_IDA),
            vuelta=_make_direction(
                "TM-05",
                "vuelta",
                TM05_VUELTA_STOPS,
                TM05_ITINERARY_VUELTA,
                historical_km=12.26,
            ),
        ),
    ]
    route_data[1].ida.historicalReferenceKm = 12.33
    return {route.id: route for route in route_data}


def _read_routes() -> dict[str, GeographicRouteData]:
    if not DATA_FILE.exists():
        return _seed_routes()
    parsed = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    if not isinstance(parsed, dict):
        raise ValueError(f"El archivo geográfico debe contener un objeto: {DATA_FILE}")
    routes = {
        route_id: GeographicRouteData.model_validate(route)
        for route_id, route in parsed.items()
    }
    if set(routes) != {"TM-04", "TM-05"}:
        raise ValueError(f"El archivo geográfico no contiene las dos rutas esperadas: {DATA_FILE}")
    return routes


def _write_routes(routes: dict[str, GeographicRouteData]) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    temporary = DATA_FILE.with_suffix(".tmp")
    temporary.write_text(
        json.dumps(
            {route_id: route.model_dump(mode="json") for route_id, route in routes.items()},
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    temporary.replace(DATA_FILE)


def _route_data() -> dict[str, GeographicRouteData]:
    routes = _read_routes()
    if not DATA_FILE.exists():
        _write_routes(routes)
    return routes


def _refresh_direction(direction_data: RouteDirectionData) -> None:
    for index, stop in enumerate(direction_data.stops, start=1):
        context = get_stop_context(stop.routeId, direction_data.direction, index, stop.name)
        changed_context = stop.order != index or stop.itineraryHint != context.corridor
        direction_data.stops[index - 1] = stop.model_copy(
            update={
                "order": index,
                "expectedDistrict": context.district,
                "itineraryHint": context.corridor,
                "candidates": [] if changed_context else stop.candidates,
            }
        )
    direction_data.metrics = _metrics(direction_data.stops, direction_data.segments)
    diagnostics: list[GeoDiagnosticIssue] = []
    seen_coordinates: dict[tuple[float, float], GeoStop] = {}
    seen_names: dict[str, list[GeoStop]] = {}
    for stop in direction_data.stops:
        normalized_name = " ".join(stop.name.casefold().split())
        same_name = seen_names.setdefault(normalized_name, [])
        if same_name:
            diagnostics.append(
                GeoDiagnosticIssue(
                    id=f"repeated-name-{stop.id}",
                    severity="info",
                    code="nombre_repetido",
                    direction=direction_data.direction,
                    stopId=stop.id,
                    message=(
                        f"'{stop.name}' aparece en más de un punto de la secuencia; "
                        "se conservan todas las ocurrencias para su revisión."
                    ),
                )
            )
        same_name.append(stop)
        if stop.lat is None or stop.lng is None:
            continue
        if not is_in_huancayo_area(stop.lat, stop.lng):
            diagnostics.append(
                GeoDiagnosticIssue(
                    id=f"outside-{stop.id}",
                    severity="error",
                    code="fuera_del_area",
                    direction=direction_data.direction,
                    stopId=stop.id,
                    message=f"'{stop.name}' está fuera del área geográfica admitida.",
                )
            )
        coordinate_key = (round(stop.lat, 6), round(stop.lng, 6))
        previous = seen_coordinates.get(coordinate_key)
        if previous is not None:
            diagnostics.append(
                GeoDiagnosticIssue(
                    id=f"same-coordinate-{previous.id}-{stop.id}",
                    severity="warning",
                    code="coordenada_repetida",
                    direction=direction_data.direction,
                    stopId=stop.id,
                    message=(
                        f"'{previous.name}' y '{stop.name}' comparten coordenadas; "
                        "verifica si es intencional. Ningún paradero se elimina automáticamente."
                    ),
                )
            )
            if previous.order + 1 == stop.order:
                segment = next(
                    (
                        item
                        for item in direction_data.segments
                        if item.fromStopId == previous.id and item.toStopId == stop.id
                    ),
                    None,
                )
                if segment is not None:
                    segment.geometry = None
                    segment.distanceKm = None
                    segment.durationMin = None
                    segment.source = ""
                    segment.calculatedAt = None
                    segment.osrmStreets = []
                    segment.itineraryMatched = None
                    segment.status = "desconectado"
                    segment.observations = (
                        "Los paraderos consecutivos comparten coordenadas; revisa ambos puntos antes de unirlos."
                    )
                    diagnostics.append(
                        GeoDiagnosticIssue(
                            id=f"co-located-segment-{segment.id}",
                            severity="warning",
                            code="coordenadas_identicas",
                            direction=direction_data.direction,
                            segmentId=segment.id,
                            message=segment.observations,
                        )
                    )
        else:
            seen_coordinates[coordinate_key] = stop
    for segment in direction_data.segments:
        start = next((stop for stop in direction_data.stops if stop.id == segment.fromStopId), None)
        end = next((stop for stop in direction_data.stops if stop.id == segment.toStopId), None)
        if (
            start is not None
            and end is not None
            and start.lat is not None
            and start.lng is not None
            and end.lat is not None
            and end.lng is not None
            and haversine_km(start.lat, start.lng, end.lat, end.lng) > 8
        ):
            diagnostics.append(
                GeoDiagnosticIssue(
                    id=f"long-jump-{segment.id}",
                    severity="warning",
                    code="salto_excesivo",
                    direction=direction_data.direction,
                    segmentId=segment.id,
                    message="Los paraderos consecutivos están a más de 8 km en línea recta; revisa ubicación y sentido.",
                )
            )
        if segment.status == "desconectado":
            diagnostics.append(
                GeoDiagnosticIssue(
                    id=f"disconnected-{segment.id}",
                    severity="error",
                    code="segmento_desconectado",
                    direction=direction_data.direction,
                    segmentId=segment.id,
                    message="OSRM no encontró geometría vial conectada para el segmento.",
                )
            )
        if segment.status == "salto_excesivo" and not any(
            item.id == f"long-jump-{segment.id}" for item in diagnostics
        ):
            diagnostics.append(
                GeoDiagnosticIssue(
                    id=f"long-jump-{segment.id}",
                    severity="warning",
                    code="salto_excesivo",
                    direction=direction_data.direction,
                    segmentId=segment.id,
                    message=segment.observations or "Revisa la distancia y el sentido de este segmento.",
                )
            )
    pending_count = direction_data.metrics.pendingStops
    if pending_count:
        diagnostics.append(
            GeoDiagnosticIssue(
                id=f"pending-{direction_data.direction}",
                severity="info",
                code="paraderos_pendientes",
                direction=direction_data.direction,
                message=f"{pending_count} paraderos aún no tienen coordenadas verificadas.",
            )
        )
    direction_data.diagnostics = diagnostics


def _refresh_route_state(route: GeographicRouteData) -> None:
    directions = (route.ida, route.vuelta)
    if all(stop.status == "validado" for direction in directions for stop in direction.stops):
        route.validationState = "validado"
    elif any(
        stop.status in ("geocodificado_automaticamente", "revisado", "validado")
        for direction in directions
        for stop in direction.stops
    ):
        route.validationState = "en_revision"
    else:
        route.validationState = "pendiente"


def _get_route(routes: dict[str, GeographicRouteData], route_id: str) -> GeographicRouteData:
    if route_id not in ("TM-04", "TM-05"):
        raise KeyError(f"Ruta desconocida: {route_id}")
    return routes[route_id]  # type: ignore[return-value]


def _get_direction(route: GeographicRouteData, direction: DirectionCode) -> RouteDirectionData:
    return route.ida if direction == "ida" else route.vuelta


def get_geographic_routes() -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        return GeographicRoutesResponse(
            generatedAt=_now(),
            referenceDisclaimer=REFERENCE_DISCLAIMER,
            sources=PROVENANCE_SOURCES,
            routes=list(routes.values()),
        )


def get_route_stops(route_id: str, direction: Optional[DirectionCode] = None) -> dict[str, Any]:
    with ROUTE_LOCK:
        route = _get_route(_route_data(), route_id)
        dirs = (route.ida, route.vuelta) if direction is None else (_get_direction(route, direction),)
        return {"routeId": route_id, "directions": [item.model_dump(mode="json") for item in dirs]}


def get_route_geometry(route_id: str, direction: Optional[DirectionCode] = None) -> dict[str, Any]:
    with ROUTE_LOCK:
        route = _get_route(_route_data(), route_id)
        dirs = (route.ida, route.vuelta) if direction is None else (_get_direction(route, direction),)
        features: list[dict[str, Any]] = []
        for item in dirs:
            for segment in item.segments:
                if segment.geometry is not None:
                    features.append(
                        {
                            "type": "Feature",
                            "geometry": segment.geometry,
                            "properties": segment.model_dump(
                                mode="json", exclude={"geometry"}
                            ),
                        }
                    )
        return {
            "type": "FeatureCollection",
            "routeId": route_id,
            "features": features,
            "pendingSegments": sum(
                segment.geometry is None for item in dirs for segment in item.segments
            ),
        }


def update_stop(route_id: str, stop_id: str, payload: StopUpdatePayload) -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        route = _get_route(routes, route_id)
        direction = _get_direction(route, payload.direction)
        index = next((i for i, stop in enumerate(direction.stops) if stop.id == stop_id), None)
        if index is None:
            raise KeyError(f"Paradero no encontrado: {stop_id}")
        if (payload.lat is None) != (payload.lng is None):
            raise ValueError("Se deben proporcionar latitud y longitud conjuntamente.")
        if payload.lat is not None and payload.lng is not None and not is_in_huancayo_area(
            payload.lat, payload.lng
        ):
            raise ValueError("Las coordenadas deben estar dentro del área de Huancayo.")

        stop = direction.stops[index]
        fields = payload.model_dump(exclude_unset=True)
        fields.pop("direction", None)
        new_order = fields.pop("order", None)
        fields.pop("rebuildTouchingSegments", None)
        candidate_index = fields.pop("selectedCandidateIndex", None)
        if "name" in fields and fields["name"] != stop.name:
            fields["candidates"] = []
        if candidate_index is not None:
            if candidate_index >= len(stop.candidates):
                raise ValueError("El candidato geográfico seleccionado no existe.")
            candidate = stop.candidates[candidate_index]
            fields.update(
                lat=candidate.lat,
                lng=candidate.lng,
                address=candidate.displayName,
                source=candidate.source,
                confidence="media",
                status="revisado",
            )
        if fields.get("lat") is None and "lat" in fields and "lng" in fields:
            fields.update(
                address="",
                source="",
                confidence="ninguna",
                status="pendiente",
            )
        if "lat" in fields and "lng" in fields and fields["lat"] is not None:
            fields.setdefault("status", "revisado")
            fields.setdefault("confidence", "media")
            fields.setdefault("source", "Corrección manual del editor de recorridos")
        stop = stop.model_copy(update={**fields, "updatedAt": _now()})
        direction.stops[index] = stop

        if new_order is not None:
            if new_order > len(direction.stops):
                raise ValueError("El orden indicado excede la cantidad de paraderos.")
            moved = direction.stops.pop(index)
            direction.stops.insert(new_order - 1, moved)
            direction.segments = [
                _make_segment(route.id, direction.direction, a, b)
                for a, b in zip(direction.stops, direction.stops[1:])
            ]
        elif payload.rebuildTouchingSegments:
            direction.segments = [
                _make_segment(route.id, direction.direction, a, b)
                for a, b in zip(direction.stops, direction.stops[1:])
            ]
        _refresh_direction(direction)
        _refresh_route_state(route)
        _write_routes(routes)
        return get_geographic_routes()


def add_stop(route_id: str, payload: StopCreatePayload) -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        route = _get_route(routes, route_id)
        direction = _get_direction(route, payload.direction)
        order = payload.order or len(direction.stops) + 1
        if order > len(direction.stops) + 1:
            raise ValueError("El orden indicado excede la cantidad de paraderos.")
        if (payload.lat is None) != (payload.lng is None):
            raise ValueError("Se deben proporcionar latitud y longitud conjuntamente.")
        if payload.lat is not None and payload.lng is not None and not is_in_huancayo_area(
            payload.lat, payload.lng
        ):
            raise ValueError("Las coordenadas deben estar dentro del área de Huancayo.")
        context = get_stop_context(route.id, payload.direction, order, payload.name)
        stop = GeoStop(
            id=f"{route_id.lower()}-{payload.direction}-{uuid4().hex}",
            routeId=route.id,
            direction=payload.direction,
            order=order,
            name=payload.name,
            reference=payload.reference or context.corridor,
            expectedDistrict=context.district,
            itineraryHint=context.corridor,
            lat=payload.lat,
            lng=payload.lng,
            source="Corrección manual del editor de recorridos" if payload.lat is not None else "",
            confidence="media" if payload.lat is not None else "ninguna",
            status="revisado" if payload.lat is not None else "pendiente",
        )
        direction.stops.insert(order - 1, stop)
        direction.segments = [
            _make_segment(route.id, direction.direction, a, b)
            for a, b in zip(direction.stops, direction.stops[1:])
        ]
        _refresh_direction(direction)
        _refresh_route_state(route)
        _write_routes(routes)
        return get_geographic_routes()


def delete_stop(route_id: str, stop_id: str, direction: DirectionCode) -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        route = _get_route(routes, route_id)
        direction_data = _get_direction(route, direction)
        index = next((i for i, stop in enumerate(direction_data.stops) if stop.id == stop_id), None)
        if index is None:
            raise KeyError(f"Paradero no encontrado: {stop_id}")
        direction_data.stops.pop(index)
        direction_data.segments = [
            _make_segment(route.id, direction, a, b)
            for a, b in zip(direction_data.stops, direction_data.stops[1:])
        ]
        _refresh_direction(direction_data)
        _refresh_route_state(route)
        _write_routes(routes)
        return get_geographic_routes()


def geocode_stop(route_id: str, stop_id: str, direction: DirectionCode) -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        route = _get_route(routes, route_id)
        direction_data = _get_direction(route, direction)
        index = next((i for i, stop in enumerate(direction_data.stops) if stop.id == stop_id), None)
        if index is None:
            raise KeyError(f"Paradero no encontrado: {stop_id}")
        stop = direction_data.stops[index]
        if stop.status == "validado":
            raise ValueError("El paradero ya está validado; no se reemplazará automáticamente su ubicación.")
        context = get_stop_context(route.id, direction, stop.order, stop.name)
        candidates = collect_candidates_for_stop(
            NOMINATIM, route.id, direction, stop.order, stop.name
        )
        scored = []
        prev_coord = next(
            (
                (other.lat, other.lng)
                for other in reversed(direction_data.stops[:index])
                if other.lat is not None and other.lng is not None
            ),
            None,
        )
        next_coord = next(
            (
                (other.lat, other.lng)
                for other in direction_data.stops[index + 1 :]
                if other.lat is not None and other.lng is not None
            ),
            None,
        )
        for candidate in candidates:
            score = _score_candidate(
                candidate,
                stop.name,
                stop.expectedDistrict,
                context.corridor,
                prev_coord,
                next_coord,
            )
            scored.append(candidate.model_copy(update={"score": score}))
        scored.sort(key=lambda candidate: candidate.score, reverse=True)
        best = scored[0] if scored else None
        if best is not None and best.score >= 16:
            stop = stop.model_copy(
                update={
                    "lat": best.lat,
                    "lng": best.lng,
                    "address": best.displayName,
                    "source": best.source,
                    "confidence": "media" if best.score >= 28 else "baja",
                    "status": "geocodificado_automaticamente",
                    "candidates": scored[:5],
                    "notes": "Resultado preliminar Nominatim; requiere revisión humana.",
                    "updatedAt": _now(),
                }
            )
        else:
            stop = stop.model_copy(
                update={
                    "candidates": scored[:5],
                    "notes": "Nominatim no devolvió una coincidencia suficiente; el punto sigue pendiente.",
                    "updatedAt": _now(),
                }
            )
        direction_data.stops[index] = stop
        direction_data.segments = [
            _make_segment(route.id, direction, a, b)
            for a, b in zip(direction_data.stops, direction_data.stops[1:])
        ]
        _refresh_direction(direction_data)
        _refresh_route_state(route)
        _write_routes(routes)
        return get_geographic_routes()


def validate_route(
    route_id: str,
    direction: Optional[DirectionCode],
    stop_ids: Optional[list[str]],
    mark_reviewed_as_validated: bool,
    notes: Optional[str],
) -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        route = _get_route(routes, route_id)
        directions = (route.ida, route.vuelta) if direction is None else (_get_direction(route, direction),)
        targets = set(stop_ids) if stop_ids is not None else None
        now = _now()
        for direction_data in directions:
            for stop in direction_data.stops:
                if targets is not None and stop.id not in targets:
                    continue
                if stop_ids is None and not mark_reviewed_as_validated:
                    continue
                if stop.lat is None or stop.lng is None:
                    raise ValueError(f"No se puede validar '{stop.name}' sin coordenadas.")
                if stop_ids is not None or (
                    mark_reviewed_as_validated and stop.status == "revisado"
                ):
                    stop.status = "validado"
                    stop.updatedAt = now
                    if notes:
                        stop.notes = notes
        if targets is not None:
            found = sum(
                stop.id in targets
                for direction_data in (route.ida, route.vuelta)
                for stop in direction_data.stops
            )
            if found != len(targets):
                raise KeyError("Uno o más paraderos seleccionados no existen en la ruta.")
        _refresh_route_state(route)
        _write_routes(routes)
        return get_geographic_routes()


def _road_names(osrm_leg: dict[str, Any]) -> list[str]:
    names = []
    for step in osrm_leg.get("steps", []):
        name = step.get("name")
        if name and name not in names:
            names.append(name)
    return names


def _leg_geometry(osrm_leg: dict[str, Any]) -> Optional[dict[str, Any]]:
    coordinates = [
        point
        for step in osrm_leg.get("steps", [])
        for point in (step.get("geometry") or {}).get("coordinates", [])
    ]
    if not coordinates:
        return None
    deduplicated = [coordinates[0]]
    for point in coordinates[1:]:
        if point != deduplicated[-1]:
            deduplicated.append(point)
    if len(deduplicated) < 2:
        return None
    return {"type": "LineString", "coordinates": deduplicated}


def _request_osrm(stops: list[GeoStop]) -> list[dict[str, Any]]:
    global LAST_OSRM_REQUEST_TS
    coordinates = ";".join(f"{stop.lng},{stop.lat}" for stop in stops)
    url = f"{OSRM_URL}/{coordinates}?overview=false&steps=true&geometries=geojson"
    request = urllib.request.Request(url, headers={"User-Agent": "TransAlfaOptimizerGIS/2.0"})
    with OSRM_RATE_LOCK:
        wait = OSRM_MIN_INTERVAL_SEC - (time.monotonic() - LAST_OSRM_REQUEST_TS)
        if wait > 0:
            time.sleep(wait)
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                result = json.loads(response.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            raise RuntimeError(f"No fue posible consultar OSRM: {error}") from error
        finally:
            LAST_OSRM_REQUEST_TS = time.monotonic()
    if result.get("code") != "Ok" or not result.get("routes"):
        raise RuntimeError(f"OSRM rechazó la reconstrucción: {result.get('message', result.get('code'))}")
    route_legs = result["routes"][0].get("legs", [])
    if len(route_legs) != len(stops) - 1:
        raise RuntimeError("OSRM no devolvió un segmento por cada par de paraderos consecutivos.")
    return route_legs


def rebuild_route(
    route_id: str,
    direction: Optional[DirectionCode],
    segment_id: Optional[str],
    stop_id: Optional[str],
    geocode_missing: bool,
) -> GeographicRoutesResponse:
    with ROUTE_LOCK:
        routes = _route_data()
        route = _get_route(routes, route_id)
        directions = (route.ida, route.vuelta) if direction is None else (_get_direction(route, direction),)
        if geocode_missing:
            for direction_data in directions:
                for stop in direction_data.stops:
                    if stop.lat is None or stop.lng is None:
                        # Network requests remain explicitly opt-in and one stop at a time.
                        raise ValueError(
                            "Geocodifica los paraderos pendientes desde el editor antes de reconstruir."
                        )

        rebuilt_count = 0
        osrm_errors: list[str] = []
        for direction_data in directions:
            selected = [
                segment
                for segment in direction_data.segments
                if (segment_id is None or segment.id == segment_id)
                and (stop_id is None or stop_id in (segment.fromStopId, segment.toStopId))
            ]
            if not selected:
                if segment_id is not None or stop_id is not None:
                    raise KeyError("No se encontró el segmento indicado.")
                continue
            selected_ids = {segment.id for segment in selected}
            runs: list[list[GeoStop]] = []
            current: list[GeoStop] = []
            for stop in direction_data.stops:
                if stop.lat is None or stop.lng is None:
                    if len(current) >= 2:
                        runs.append(current)
                    current = []
                elif not current:
                    current = [stop]
                else:
                    pair_id = f"{current[-1].id}--{stop.id}"
                    if pair_id not in selected_ids:
                        if len(current) >= 2:
                            runs.append(current)
                        current = [stop]
                    else:
                        current.append(stop)
            if len(current) >= 2:
                runs.append(current)

            for run in runs:
                try:
                    legs = _request_osrm(run)
                except RuntimeError as error:
                    osrm_errors.append(str(error))
                    for start, end in zip(run, run[1:]):
                        segment = next(
                            item
                            for item in direction_data.segments
                            if item.fromStopId == start.id and item.toStopId == end.id
                        )
                        segment.status = "desconectado"
                        segment.source = "OSRM driving / OpenStreetMap"
                        segment.calculatedAt = _now()
                        segment.observations = f"No se pudo reconstruir el segmento: {error}"
                    continue
                for index, leg in enumerate(legs):
                    start, end = run[index], run[index + 1]
                    segment = next(
                        item
                        for item in direction_data.segments
                        if item.fromStopId == start.id and item.toStopId == end.id
                    )
                    geometry = _leg_geometry(leg)
                    distance_km = float(leg.get("distance", 0.0)) / 1000.0
                    status = "ok" if geometry else "desconectado"
                    observations = ""
                    if distance_km > 12 or haversine_km(
                        start.lat or 0.0, start.lng or 0.0, end.lat or 0.0, end.lng or 0.0
                    ) > 8:
                        status = "salto_excesivo"
                        observations = "Salto geográfico inusual; revisión manual requerida."
                    segment.geometry = geometry
                    segment.distanceKm = round(distance_km, 3)
                    segment.durationMin = round(float(leg.get("duration", 0.0)) / 60.0, 2)
                    segment.source = "OSRM driving / OpenStreetMap"
                    segment.calculatedAt = _now()
                    segment.osrmStreets = _road_names(leg)
                    segment.itineraryMatched = None
                    segment.status = status
                    segment.observations = observations
                    if geometry is None:
                        segment.status = "desconectado"
                        segment.observations = "OSRM no devolvió geometría para este tramo."
                    rebuilt_count += 1
            _refresh_direction(direction_data)
        if rebuilt_count == 0:
            if osrm_errors:
                _write_routes(routes)
                raise RuntimeError(
                    "OSRM no pudo reconstruir ningún tramo: " + " | ".join(osrm_errors)
                )
            raise ValueError(
                "No se reconstruyeron segmentos: geocodifica y revisa al menos dos paraderos consecutivos."
            )
        _write_routes(routes)
        return get_geographic_routes()

