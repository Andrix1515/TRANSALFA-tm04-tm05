from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .geo.schemas import (
    GeographicRoutesResponse,
    RebuildRoutePayload,
    StopCreatePayload,
    StopUpdatePayload,
    ValidateRoutePayload,
)
from .geo.service import (
    add_stop,
    delete_stop,
    geocode_stop,
    get_geographic_routes,
    get_route_geometry,
    get_route_stops,
    rebuild_route,
    update_stop,
    validate_route,
)
from .schemas import (
    ModelParametersSchema,
    SavedScenario,
    SavedScenarioCreate,
    SolveOptimizationRequest,
    SolveSuiteRequest,
    SolveSuiteResponse,
    SolvedModeResult,
)
from .solver import ROUTE_SLOTS, TOLL_FEE_PEN, VEHICLE_SPECS, solve_single_mode, solve_suite
from .storage import create_scenario, delete_scenario, list_scenarios

app = FastAPI(
    title="TRANS ALFA OPTIMIZER API",
    description="Motor matemático LP/MILP (HiGHS) para programación operativa de flota urbana Trans Alfa.",
    version="2.0.0",
)

cors_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
] or [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "engine": "scipy-highs",
        "model": "trans-alfa-lp-milp-v1",
    }


@app.get("/api/v1/parameters/base")
def get_base_parameters() -> dict:
    base = ModelParametersSchema()
    return {
        "parameters": base.model_dump(),
        "vehicleSpecs": VEHICLE_SPECS,
        "routeSlots": [
            {
                "key": slot.key,
                "route": slot.route,
                "timeBand": slot.time_band,
                "label": slot.label,
                "distKm": slot.dist_km,
                "velKmH": slot.vel_km_h,
                "durationHours": round(slot.dist_km / slot.vel_km_h, 4),
                "durationMinutes": round((slot.dist_km / slot.vel_km_h) * 60.0, 1),
                "rotation": slot.rot,
                "minFrequencyRounds": slot.fmin,
            }
            for slot in ROUTE_SLOTS
        ],
        "tollFeePen": TOLL_FEE_PEN,
    }


@app.get("/api/v1/optimization/audited", response_model=SolveSuiteResponse)
def get_audited_results() -> SolveSuiteResponse:
    return solve_suite(ModelParametersSchema(), scenario_id="base-estudio")


@app.post("/api/v1/optimization/solve", response_model=SolvedModeResult)
def solve_optimization_mode(payload: SolveOptimizationRequest) -> SolvedModeResult:
    return solve_single_mode(
        params=payload.parameters,
        mode_id=payload.mode,
        scenario_id=payload.scenarioId,
    )


@app.post("/api/v1/optimization/solve-suite", response_model=SolveSuiteResponse)
def solve_optimization_suite(payload: SolveSuiteRequest) -> SolveSuiteResponse:
    return solve_suite(params=payload.parameters, scenario_id=payload.scenarioId)


@app.get("/api/v1/scenarios", response_model=dict[str, list[SavedScenario]])
def get_scenarios() -> dict[str, list[SavedScenario]]:
    return {"scenarios": list_scenarios()}


@app.post("/api/v1/scenarios", response_model=SavedScenario, status_code=201)
def save_scenario(payload: SavedScenarioCreate) -> SavedScenario:
    return create_scenario(payload)


@app.delete("/api/v1/scenarios/{scenario_id}")
def remove_scenario(scenario_id: str) -> dict[str, str]:
    if scenario_id == "base-estudio":
        raise HTTPException(status_code=400, detail="No se puede eliminar el escenario base.")
    deleted = delete_scenario(scenario_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Escenario no encontrado.")
    return {"status": "deleted", "id": scenario_id}


def _geo_error(error: Exception) -> HTTPException:
    if isinstance(error, KeyError):
        return HTTPException(status_code=404, detail=str(error).strip("'"))
    if isinstance(error, ValueError):
        return HTTPException(status_code=422, detail=str(error))
    if isinstance(error, RuntimeError):
        return HTTPException(status_code=502, detail=str(error))
    raise error


@app.get("/api/v1/routes/geographic", response_model=GeographicRoutesResponse)
def get_geographic_route_data() -> GeographicRoutesResponse:
    try:
        return get_geographic_routes()
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.get("/api/v1/routes/{route_id}/stops")
def get_route_stop_data(route_id: str, direction: str | None = None) -> dict:
    try:
        if direction not in (None, "ida", "vuelta"):
            raise ValueError("El sentido debe ser ida o vuelta.")
        return get_route_stops(route_id, direction)
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.get("/api/v1/routes/{route_id}/geometry")
def get_route_geometry_data(route_id: str, direction: str | None = None) -> dict:
    try:
        if direction not in (None, "ida", "vuelta"):
            raise ValueError("El sentido debe ser ida o vuelta.")
        return get_route_geometry(route_id, direction)
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.patch("/api/v1/routes/{route_id}/stops/{stop_id}", response_model=GeographicRoutesResponse)
def patch_route_stop(
    route_id: str, stop_id: str, payload: StopUpdatePayload
) -> GeographicRoutesResponse:
    try:
        return update_stop(route_id, stop_id, payload)
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.post("/api/v1/routes/{route_id}/stops", response_model=GeographicRoutesResponse, status_code=201)
def post_route_stop(route_id: str, payload: StopCreatePayload) -> GeographicRoutesResponse:
    try:
        return add_stop(route_id, payload)
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.delete("/api/v1/routes/{route_id}/stops/{stop_id}", response_model=GeographicRoutesResponse)
def remove_route_stop(
    route_id: str, stop_id: str, direction: str
) -> GeographicRoutesResponse:
    try:
        if direction not in ("ida", "vuelta"):
            raise ValueError("El sentido debe ser ida o vuelta.")
        return delete_stop(route_id, stop_id, direction)
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.post(
    "/api/v1/routes/{route_id}/stops/{stop_id}/geocode",
    response_model=GeographicRoutesResponse,
)
def geocode_route_stop(
    route_id: str, stop_id: str, direction: str
) -> GeographicRoutesResponse:
    try:
        if direction not in ("ida", "vuelta"):
            raise ValueError("El sentido debe ser ida o vuelta.")
        return geocode_stop(route_id, stop_id, direction)
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.post("/api/v1/routes/{route_id}/rebuild", response_model=GeographicRoutesResponse)
def rebuild_geographic_route(
    route_id: str, payload: RebuildRoutePayload
) -> GeographicRoutesResponse:
    try:
        return rebuild_route(
            route_id,
            payload.direction,
            payload.segmentId,
            payload.stopId,
            payload.geocodeMissing,
        )
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error


@app.post("/api/v1/routes/{route_id}/validate", response_model=GeographicRoutesResponse)
def validate_geographic_route(
    route_id: str, payload: ValidateRoutePayload
) -> GeographicRoutesResponse:
    try:
        return validate_route(
            route_id,
            payload.direction,
            payload.stopIds,
            payload.markReviewedAsValidated,
            payload.notes,
        )
    except (KeyError, ValueError, RuntimeError) as error:
        raise _geo_error(error) from error
