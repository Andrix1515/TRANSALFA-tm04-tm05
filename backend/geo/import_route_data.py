from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from .geocoder import is_in_huancayo_area
from .schemas import GeoStop, GeographicRoutesResponse, RouteCode, RouteDirectionData
from .service import (
    ROUTE_LOCK,
    _get_route,
    _make_segment,
    _now,
    _refresh_direction,
    _refresh_route_state,
    _route_data,
    _write_routes,
    get_geographic_routes,
)

DEFAULT_SOURCE = Path(__file__).resolve().parents[2] / "trans_alfa_tm04_tm05_huancayo.json"
ROUTE_KEY_BY_ID: dict[str, RouteCode] = {"TM04": "TM-04", "TM05": "TM-05"}


def _validate_coordinate_pair(stop_data: dict[str, Any], route_id: str, direction: str) -> tuple[float | None, float | None]:
    lat, lng = stop_data.get("lat"), stop_data.get("lng")
    if (lat is None) != (lng is None):
        raise ValueError(f"{route_id} {direction} paradero {stop_data.get('orden')}: lat/lng deben venir juntas.")
    if lat is None:
        if stop_data.get("validado") is True:
            raise ValueError(f"{route_id} {direction} paradero validado no tiene coordenadas.")
        return None, None
    if isinstance(lat, bool) or isinstance(lng, bool):
        raise ValueError(f"{route_id} {direction} contiene coordenadas no numéricas.")
    try:
        lat_value, lng_value = float(lat), float(lng)
    except (TypeError, ValueError) as error:
        raise ValueError(f"{route_id} {direction} contiene coordenadas no numéricas.") from error
    if not is_in_huancayo_area(lat_value, lng_value):
        raise ValueError(
            f"{route_id} {direction} paradero {stop_data.get('orden')} queda fuera del área de Huancayo."
        )
    return lat_value, lng_value


def _import_direction(
    route_id: RouteCode,
    direction: RouteDirectionData,
    entries: Any,
    source_label: str,
) -> None:
    if not isinstance(entries, list):
        raise ValueError(f"{route_id} {direction.direction}: se esperaba una lista de paraderos.")
    if len(entries) != len(direction.stops):
        raise ValueError(
            f"{route_id} {direction.direction}: se esperaban {len(direction.stops)} paraderos y hay {len(entries)}."
        )

    coordinates_changed = False
    for order, (current, raw) in enumerate(zip(direction.stops, entries), start=1):
        if not isinstance(raw, dict):
            raise ValueError(f"{route_id} {direction.direction} paradero {order}: formato inválido.")
        if raw.get("orden") != order or raw.get("nombre") != current.name:
            raise ValueError(
                f"{route_id} {direction.direction} posición {order}: "
                f"se esperaba '{current.name}' y se recibió '{raw.get('nombre')}'. No se importó nada."
            )
        lat, lng = _validate_coordinate_pair(raw, route_id, direction.direction)
        source_url = raw.get("source_url")
        source = source_url.strip() if isinstance(source_url, str) else ""
        import_source = source or source_label
        is_validated = raw.get("validado") is True
        if is_validated and lat is None:
            raise ValueError(f"{route_id} {direction.direction} paradero {order}: falta la coordenada validada.")

        is_manual_edit = (
            current.status in ("revisado", "validado")
            and bool(current.source)
            and current.source != import_source
        )
        if is_manual_edit:
            continue

        precision = str(raw.get("precision") or "sin_precisión_declarada")
        reference = raw.get("referencia_vial")
        district = raw.get("distrito")
        new_status = (
            "validado"
            if is_validated
            else "geocodificado_automaticamente"
            if lat is not None
            else "pendiente"
        )
        confidence = (
            "alta"
            if precision == "exacta"
            else "media"
            if precision == "aproximada"
            else "ninguna"
            if lat is None
            else "baja"
        )
        notes = (
            f"Importado de {source_label}; precisión declarada: {precision}."
            if lat is not None
            else f"El archivo fuente declara este paradero como no verificado ({precision})."
        )
        replacement = current.model_copy(
            update={
                "lat": lat,
                "lng": lng,
                "reference": reference.strip() if isinstance(reference, str) else current.reference,
                "expectedDistrict": district.strip() if isinstance(district, str) else current.expectedDistrict,
                "address": reference.strip() if isinstance(reference, str) else "",
                "source": import_source,
                "confidence": confidence,
                "status": new_status,
                "candidates": [],
                "notes": notes,
                "updatedAt": _now() if lat is not None else None,
            }
        )
        coordinates_changed = coordinates_changed or (current.lat, current.lng) != (lat, lng)
        direction.stops[order - 1] = replacement

    if coordinates_changed:
        direction.segments = [
            _make_segment(route_id, direction.direction, start, end)
            for start, end in zip(direction.stops, direction.stops[1:])
        ]
    _refresh_direction(direction)


def import_route_data(source_path: Path = DEFAULT_SOURCE) -> GeographicRoutesResponse:
    source_path = source_path.resolve()
    if not source_path.is_file():
        raise FileNotFoundError(f"No se encontró el archivo geográfico: {source_path}")
    document = json.loads(source_path.read_text(encoding="utf-8"))
    if not isinstance(document, dict) or not isinstance(document.get("rutas"), dict):
        raise ValueError("El archivo geográfico debe tener los objetos metadata y rutas.")
    metadata = document.get("metadata")
    if not isinstance(metadata, dict) or metadata.get("sistema_coordenadas") != "WGS84 (EPSG:4326)":
        raise ValueError("El archivo debe declarar coordenadas WGS84 (EPSG:4326).")
    declared_summary = metadata.get("resumen")
    if isinstance(declared_summary, dict):
        expected = declared_summary.get("total_paraderos_en_rutas")
        input_count = sum(
            len(route.get(direction, []))
            for route in document["rutas"].values()
            if isinstance(route, dict)
            for direction in ("ida", "vuelta")
        )
        if expected is not None and expected != input_count:
            raise ValueError(f"El resumen indica {expected} paraderos; el archivo contiene {input_count}.")
        input_stops = [
            stop
            for route in document["rutas"].values()
            if isinstance(route, dict)
            for direction in ("ida", "vuelta")
            for stop in route.get(direction, [])
            if isinstance(stop, dict)
        ]
        validated_count = sum(stop.get("validado") is True for stop in input_stops)
        pending_count = sum(
            stop.get("lat") is None and stop.get("lng") is None for stop in input_stops
        )
        if declared_summary.get("con_coordenada_validada") not in (None, validated_count):
            raise ValueError("El conteo de coordenadas validadas no coincide con los puntos del archivo.")
        if declared_summary.get("sin_coordenada_verificada") not in (None, pending_count):
            raise ValueError("El conteo de paraderos sin coordenada no coincide con el archivo.")

    with ROUTE_LOCK:
        routes = _route_data()
        source_label = source_path.name
        for route_key, route_id in ROUTE_KEY_BY_ID.items():
            raw_route = document["rutas"].get(route_key)
            if not isinstance(raw_route, dict):
                raise ValueError(f"Falta la ruta {route_key} en el archivo geográfico.")
            route = _get_route(routes, route_id)
            for direction_code, route_direction in (("ida", route.ida), ("vuelta", route.vuelta)):
                _import_direction(
                    route_id, route_direction, raw_route.get(direction_code), source_label
                )
            _refresh_route_state(route)
        _write_routes(routes)

    return get_geographic_routes()


def main() -> None:
    parser = argparse.ArgumentParser(description="Importar coordenadas verificadas para TM-04 y TM-05.")
    parser.add_argument("source", nargs="?", type=Path, default=DEFAULT_SOURCE)
    args = parser.parse_args()
    response = import_route_data(args.source)
    for route in response.routes:
        for direction in (route.ida, route.vuelta):
            metrics = direction.metrics
            print(
                f"{route.code} {direction.direction}: {metrics.validatedStops} validados, "
                f"{metrics.pendingStops} pendientes, {metrics.reconstructedSegments}/"
                f"{metrics.totalSegments} segmentos reconstruidos"
            )


if __name__ == "__main__":
    main()
