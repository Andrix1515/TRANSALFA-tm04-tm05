from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, linprog, milp

from .schemas import (
    BreakdownItem,
    ConstraintEvaluation,
    DualDiagnostics,
    ModelParametersSchema,
    OptimizationModeId,
    RouteCode,
    SolveSuiteResponse,
    SolvedModeResult,
    TimeBandCode,
    VariableAllocationItem,
    VehicleType,
)

VEHICLES_ORDER: tuple[VehicleType, ...] = ("County", "Rosa", "Coaster")

VEHICLE_SPECS: dict[VehicleType, dict[str, float]] = {
    "County": {"plazas": 31.0, "km_gal": 17.0, "mant_km": 0.35},
    "Rosa": {"plazas": 29.0, "km_gal": 14.0, "mant_km": 0.40},
    "Coaster": {"plazas": 29.0, "km_gal": 15.0, "mant_km": 0.38},
}


@dataclass(frozen=True)
class RouteSlot:
    key: str
    route: RouteCode
    time_band: TimeBandCode
    label: str
    dist_km: float
    vel_km_h: float
    rot: float
    fmin: int


ROUTE_SLOTS: tuple[RouteSlot, ...] = (
    RouteSlot("R1", "TM-04", "Valle", "TM-04 Valle", 46.0, 17.0, 3.0, 19),
    RouteSlot("R2", "TM-04", "Punta", "TM-04 Punta", 46.0, 14.0, 4.2, 50),
    RouteSlot("R3", "TM-05", "Valle", "TM-05 Valle", 26.0, 17.0, 3.0, 19),
    RouteSlot("R4", "TM-05", "Punta", "TM-05 Punta", 26.0, 14.0, 4.0, 50),
)

TOLL_FEE_PEN = 3.0


@dataclass
class BuiltModel:
    params: ModelParametersSchema
    weighted_fare: float
    variables: list[tuple[VehicleType, RouteSlot, str]]
    dur: dict[str, float]
    q: dict[tuple[VehicleType, str], float]
    c: dict[tuple[VehicleType, str], float]
    m: dict[tuple[VehicleType, str], float]
    A: np.ndarray
    b: np.ndarray
    constraint_meta: list[dict[str, Any]]


def build_model(params: ModelParametersSchema) -> BuiltModel:
    unidades: dict[VehicleType, int] = {
        "County": params.fleet.countyUnits,
        "Rosa": params.fleet.rosaUnits,
        "Coaster": params.fleet.coasterUnits,
    }
    h_banda: dict[TimeBandCode, float] = {
        "Valle": params.resources.valleyHours,
        "Punta": params.resources.peakHours,
    }
    dem: dict[str, float] = {
        "R1": params.demand.tm04Valley,
        "R2": params.demand.tm04Peak,
        "R3": params.demand.tm05Valley,
        "R4": params.demand.tm05Peak,
    }

    p_est = params.fares.studentSharePercent / 100.0
    weighted_fare = params.fares.general * (1.0 - p_est) + params.fares.student * p_est
    diesel = params.fuel.pricePerGallon

    dur = {slot.key: slot.dist_km / slot.vel_km_h for slot in ROUTE_SLOTS}

    variables: list[tuple[VehicleType, RouteSlot, str]] = []
    q: dict[tuple[VehicleType, str], float] = {}
    c: dict[tuple[VehicleType, str], float] = {}
    m: dict[tuple[VehicleType, str], float] = {}

    for row_idx, v_type in enumerate(VEHICLES_ORDER, start=1):
        spec = VEHICLE_SPECS[v_type]
        for col_idx, slot in enumerate(ROUTE_SLOTS, start=1):
            code = f"X({row_idx},{col_idx})"
            variables.append((v_type, slot, code))
            key = (v_type, slot.key)
            q[key] = spec["plazas"] * slot.rot
            c[key] = (diesel / spec["km_gal"] + spec["mant_km"]) * slot.dist_km + TOLL_FEE_PEN
            m[key] = weighted_fare * q[key] - c[key]

    A_rows: list[list[float]] = []
    b_vals: list[float] = []
    constraint_meta: list[dict[str, Any]] = []

    # (1)-(6) Disponibilidad horaria por tipo de vehiculo y franja
    for v_type in VEHICLES_ORDER:
        for band in ("Valle", "Punta"):
            row = [
                dur[slot.key] if (vt == v_type and slot.time_band == band) else 0.0
                for vt, slot, _ in variables
            ]
            rhs = h_banda[band] * unidades[v_type]
            A_rows.append(row)
            b_vals.append(rhs)
            constraint_meta.append(
                {
                    "index": len(constraint_meta) + 1,
                    "name": f"Horas {v_type} ({band.lower()})",
                    "group": "Disponibilidad horaria de vehículos",
                    "operator": "<=",
                    "display_rhs": rhs,
                    "sign": 1.0,
                }
            )

    # (7) Horas de conductor
    A_rows.append([dur[slot.key] for _, slot, _ in variables])
    b_vals.append(float(params.resources.driverHours))
    constraint_meta.append(
        {
            "index": 7,
            "name": "Horas de conductor",
            "group": "Horas de conductor",
            "operator": "<=",
            "display_rhs": float(params.resources.driverHours),
            "sign": 1.0,
        }
    )

    # (8) Caja diaria para costos variables
    A_rows.append([c[(vt, slot.key)] for vt, slot, _ in variables])
    b_vals.append(float(params.resources.availableBudget))
    constraint_meta.append(
        {
            "index": 8,
            "name": "Caja diaria para costos variables (S/)",
            "group": "Presupuesto de costos variables",
            "operator": "<=",
            "display_rhs": float(params.resources.availableBudget),
            "sign": 1.0,
        }
    )

    # (9)-(12) Demanda maxima por ruta-franja
    for slot in ROUTE_SLOTS:
        A_rows.append([q[(vt, s.key)] if s.key == slot.key else 0.0 for vt, s, _ in variables])
        b_vals.append(float(dem[slot.key]))
        constraint_meta.append(
            {
                "index": len(constraint_meta) + 1,
                "name": f"Demanda máxima {slot.label}",
                "group": "Demanda máxima",
                "operator": "<=",
                "display_rhs": float(dem[slot.key]),
                "sign": 1.0,
            }
        )

    # (13)-(16) Frecuencia minima por ruta-franja (<= multiplicando por -1)
    for slot in ROUTE_SLOTS:
        A_rows.append([-1.0 if s.key == slot.key else 0.0 for _, s, _ in variables])
        b_vals.append(-float(slot.fmin))
        constraint_meta.append(
            {
                "index": len(constraint_meta) + 1,
                "name": f"Frecuencia mínima {slot.label}",
                "group": "Frecuencia mínima",
                "operator": ">=",
                "display_rhs": float(slot.fmin),
                "sign": -1.0,
            }
        )

    return BuiltModel(
        params=params,
        weighted_fare=weighted_fare,
        variables=variables,
        dur=dur,
        q=q,
        c=c,
        m=m,
        A=np.array(A_rows, dtype=float),
        b=np.array(b_vals, dtype=float),
        constraint_meta=constraint_meta,
    )


def _build_allocations(
    model: BuiltModel, x_values: np.ndarray, is_integer: bool
) -> list[VariableAllocationItem]:
    items: list[VariableAllocationItem] = []
    for idx, (vt, slot, code) in enumerate(model.variables):
        raw_val = float(x_values[idx])
        rounds = float(round(raw_val)) if is_integer else round(raw_val, 4)
        if abs(rounds) < 1e-6:
            rounds = 0.0
        key = (vt, slot.key)
        margin_val = model.m[key]
        items.append(
            VariableAllocationItem(
                code=code,
                vehicle=vt,
                route=slot.route,
                timeBand=slot.time_band,
                routeKey=slot.key,
                combinationLabel=slot.label,
                rounds=rounds,
                passengersPerRound=round(model.q[key], 2),
                variableCostPerRound=round(model.c[key], 2),
                marginPerRound=round(margin_val, 2),
                marginPerHour=round(margin_val / model.dur[slot.key], 2),
            )
        )
    return items


def _build_breakdowns(
    allocations: list[VariableAllocationItem],
) -> tuple[list[BreakdownItem], list[BreakdownItem], list[BreakdownItem]]:
    def aggregate(keys: list[str], selector) -> list[BreakdownItem]:
        out: list[BreakdownItem] = []
        for k in keys:
            matched = [a for a in allocations if selector(a) == k]
            rounds = round(sum(a.rounds for a in matched), 4)
            active = sum(1 for a in matched if a.rounds > 1e-6)
            margin = round(sum(a.rounds * a.marginPerRound for a in matched), 2)
            out.append(
                BreakdownItem(
                    label=k,
                    rounds=rounds,
                    activeCombinations=active,
                    estimatedMargin=margin,
                )
            )
        return out

    by_vehicle = aggregate(["County", "Rosa", "Coaster"], lambda a: a.vehicle)
    by_route = aggregate(["TM-04", "TM-05"], lambda a: a.route)
    by_band = aggregate(["Valle", "Punta"], lambda a: a.timeBand)
    return by_vehicle, by_route, by_band


def _evaluate_constraints(model: BuiltModel, x_values: np.ndarray) -> list[ConstraintEvaluation]:
    lhs_raw = model.A @ x_values
    evaluations: list[ConstraintEvaluation] = []
    for idx, meta in enumerate(model.constraint_meta):
        sign = meta["sign"]
        lhs_disp = float(lhs_raw[idx] * sign)
        rhs_disp = float(meta["display_rhs"])
        if meta["operator"] == "<=":
            slack = rhs_disp - lhs_disp
            satisfied = lhs_disp <= rhs_disp + 1e-5
            util = (lhs_disp / rhs_disp * 100.0) if rhs_disp > 0 else None
        else:
            slack = lhs_disp - rhs_disp
            satisfied = lhs_disp >= rhs_disp - 1e-5
            util = (lhs_disp / rhs_disp * 100.0) if rhs_disp > 0 else None

        evaluations.append(
            ConstraintEvaluation(
                index=meta["index"],
                name=meta["name"],
                group=meta["group"],
                operator=meta["operator"],
                lhs=round(lhs_disp, 2),
                rhs=round(rhs_disp, 2),
                slack=round(slack, 2),
                utilizationPercent=round(util, 1) if util is not None else None,
                satisfied=satisfied,
            )
        )
    return evaluations


def _is_base_parameters(params: ModelParametersSchema) -> bool:
    base = ModelParametersSchema()
    return params.model_dump() == base.model_dump()


def solve_suite(params: ModelParametersSchema, scenario_id: str = "custom") -> SolveSuiteResponse:
    t0 = time.perf_counter()
    model = build_model(params)
    obj = -np.array([model.m[(vt, slot.key)] for vt, slot, _ in model.variables], dtype=float)
    is_base = _is_base_parameters(params)

    coefficients = _build_allocations(model, np.zeros(len(model.variables)), is_integer=False)

    # 1) LP Continuo
    lp_res = linprog(
        obj,
        A_ub=model.A,
        b_ub=model.b,
        bounds=[(0, None)] * len(model.variables),
        method="highs",
    )

    modes: list[SolvedModeResult] = []
    lp_active_mask: list[bool] | None = None

    if lp_res.success and lp_res.x is not None:
        lp_x = lp_res.x
        lp_active_mask = [bool(val > 1e-6) for val in lp_x]
        lp_allocs = _build_allocations(model, lp_x, is_integer=False)
        lp_v, lp_r, lp_b = _build_breakdowns(lp_allocs)
        lp_constraints = _evaluate_constraints(model, lp_x)

        shadow_evals: list[ConstraintEvaluation] = []
        if lp_res.ineqlin is not None and hasattr(lp_res.ineqlin, "marginals"):
            raw_duals = -lp_res.ineqlin.marginals
            for idx, c_eval in enumerate(lp_constraints):
                # Store dual value inside slack field or separate structure; keep ConstraintEvaluation clean
                shadow_evals.append(
                    ConstraintEvaluation(
                        index=c_eval.index,
                        name=c_eval.name,
                        group=c_eval.group,
                        operator=c_eval.operator,
                        lhs=c_eval.lhs,
                        rhs=c_eval.rhs,
                        slack=round(float(raw_duals[idx]), 4),
                        utilizationPercent=c_eval.utilizationPercent,
                        satisfied=c_eval.satisfied,
                    )
                )

        reduced_list: list[dict[str, float | str]] = []
        if lp_res.lower is not None and hasattr(lp_res.lower, "marginals"):
            for idx, (vt, slot, code) in enumerate(model.variables):
                reduced_list.append(
                    {
                        "code": code,
                        "vehicle": vt,
                        "combination": slot.label,
                        "reducedCost": round(float(lp_res.lower.marginals[idx]), 4),
                    }
                )

        modes.append(
            SolvedModeResult(
                id="lp_continuo",
                name="Programación lineal continua",
                shortName="LP continuo",
                natureTag="Cota teórica continua",
                natureVariant="info",
                description="Relajación continua del modelo matemático que permite cantidades fraccionarias de vueltas. Sirve como referencia máxima teórica del margen de contribución.",
                feasible=True,
                statusMessage="Óptimo continuo alcanzado (HiGHS)",
                dailyContributionMargin=round(float(-lp_res.fun), 2),
                scheduledRounds=None,
                activeCombinations=None,
                isIntegerSolution=False,
                isAuditedReference=is_base,
                notes="No aplicable como programación discreta directa sin redondeo o restricción entera.",
                allocations=lp_allocs,
                vehicleBreakdown=lp_v,
                routeBreakdown=lp_r,
                timeBandBreakdown=lp_b,
                constraints=lp_constraints,
                dualDiagnostics=DualDiagnostics(
                    shadowPrices=shadow_evals,
                    reducedCosts=reduced_list,
                ),
            )
        )
    else:
        modes.append(
            SolvedModeResult(
                id="lp_continuo",
                name="Programación lineal continua",
                shortName="LP continuo",
                natureTag="Cota teórica continua",
                natureVariant="info",
                description="Relajación continua del modelo matemático.",
                feasible=False,
                statusMessage=f"Modelo infactible con los parámetros actuales: {lp_res.message}",
                isIntegerSolution=False,
                isAuditedReference=is_base,
                notes="Ajuste horas disponibles, caja operativa o demanda para recuperar factibilidad.",
            )
        )

    # 2) MILP Entero Global (mip_rel_gap = 0.0 para garantizar optimo exacto)
    milp_global_res = milp(
        obj,
        constraints=LinearConstraint(model.A, -np.inf, model.b),
        integrality=np.ones(len(model.variables)),
        bounds=Bounds(np.zeros(len(model.variables)), np.full(len(model.variables), np.inf)),
        options={"mip_rel_gap": 0.0},
    )

    if milp_global_res.success and milp_global_res.x is not None:
        mg_x = np.round(milp_global_res.x)
        mg_allocs = _build_allocations(model, mg_x, is_integer=True)
        mg_v, mg_r, mg_b = _build_breakdowns(mg_allocs)
        mg_constraints = _evaluate_constraints(model, mg_x)
        mg_rounds = int(round(float(mg_x.sum())))
        mg_active = int(sum(1 for val in mg_x if val > 0.5))

        modes.append(
            SolvedModeResult(
                id="milp_global",
                name="Programación lineal entera global",
                shortName="MILP entero global",
                natureTag="Óptimo entero",
                natureVariant="success",
                description="Solución óptima global con variables enteras de vueltas programadas. Maximiza el margen diario respetando todas las restricciones del modelo.",
                feasible=True,
                statusMessage="Óptimo entero global exacto (HiGHS · gap 0 %)",
                dailyContributionMargin=round(float(-milp_global_res.fun), 2),
                scheduledRounds=mg_rounds,
                activeCombinations=mg_active,
                isIntegerSolution=True,
                isAuditedReference=is_base,
                notes="Solución entera de máximo margen factible para los parámetros evaluados.",
                allocations=mg_allocs,
                vehicleBreakdown=mg_v,
                routeBreakdown=mg_r,
                timeBandBreakdown=mg_b,
                constraints=mg_constraints,
            )
        )
    else:
        modes.append(
            SolvedModeResult(
                id="milp_global",
                name="Programación lineal entera global",
                shortName="MILP entero global",
                natureTag="Óptimo entero",
                natureVariant="success",
                description="Solución óptima global con variables enteras.",
                feasible=False,
                statusMessage=f"No se encontró solución entera factible: {milp_global_res.message}",
                isIntegerSolution=True,
                isAuditedReference=is_base,
                notes="Las restricciones actuales impiden una asignación entera factible.",
            )
        )

    # 3) Plan Entero Operativo Simplificado (solo combinaciones activas en LP)
    if lp_active_mask is not None:
        ub_op = [np.inf if active else 0.0 for active in lp_active_mask]
        milp_op_res = milp(
            obj,
            constraints=LinearConstraint(model.A, -np.inf, model.b),
            integrality=np.ones(len(model.variables)),
            bounds=Bounds(np.zeros(len(model.variables)), ub_op),
            options={"mip_rel_gap": 0.0},
        )
        if milp_op_res.success and milp_op_res.x is not None:
            op_x = np.round(milp_op_res.x)
            op_allocs = _build_allocations(model, op_x, is_integer=True)
            op_v, op_r, op_b = _build_breakdowns(op_allocs)
            op_constraints = _evaluate_constraints(model, op_x)
            op_rounds = int(round(float(op_x.sum())))
            op_active = int(sum(1 for val in op_x if val > 0.5))

            modes.append(
                SolvedModeResult(
                    id="milp_simplificado",
                    name="Plan entero operativo simplificado",
                    shortName="MILP operativo simplificado",
                    natureTag="Plan operativo compacto",
                    natureVariant="warning",
                    description="Alternativa entera orientada a simplificar la gestión en despacho al activar únicamente las combinaciones positivas en la relajación LP.",
                    feasible=True,
                    statusMessage="Óptimo operativo simplificado exacto (HiGHS · gap 0 %)",
                    dailyContributionMargin=round(float(-milp_op_res.fun), 2),
                    scheduledRounds=op_rounds,
                    activeCombinations=op_active,
                    isIntegerSolution=True,
                    isAuditedReference=is_base,
                    notes="Reduce la complejidad de despacho al operar con menos combinaciones activas.",
                    allocations=op_allocs,
                    vehicleBreakdown=op_v,
                    routeBreakdown=op_r,
                    timeBandBreakdown=op_b,
                    constraints=op_constraints,
                )
            )
        else:
            modes.append(
                SolvedModeResult(
                    id="milp_simplificado",
                    name="Plan entero operativo simplificado",
                    shortName="MILP operativo simplificado",
                    natureTag="Plan operativo compacto",
                    natureVariant="warning",
                    description="Alternativa entera restringida a la base activa LP.",
                    feasible=False,
                    statusMessage=f"Plan simplificado infactible bajo las combinaciones activas LP: {milp_op_res.message}",
                    isIntegerSolution=True,
                    isAuditedReference=is_base,
                    notes="En este escenario, la simplificación a combinaciones activas LP no admite solución entera factible.",
                )
            )
    else:
        modes.append(
            SolvedModeResult(
                id="milp_simplificado",
                name="Plan entero operativo simplificado",
                shortName="MILP operativo simplificado",
                natureTag="Plan operativo compacto",
                natureVariant="warning",
                description="Alternativa entera restringida a la base activa LP.",
                feasible=False,
                statusMessage="No calculado porque la relajación continua LP resultó infactible.",
                isIntegerSolution=True,
                isAuditedReference=is_base,
                notes="Requiere una solución LP factible previa.",
            )
        )

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return SolveSuiteResponse(
        scenarioId=scenario_id,
        weightedFare=round(model.weighted_fare, 4),
        executionTimeMs=elapsed_ms,
        modes=modes,
        coefficients=coefficients,
    )


def solve_single_mode(
    params: ModelParametersSchema, mode_id: OptimizationModeId, scenario_id: str = "custom"
) -> SolvedModeResult:
    suite = solve_suite(params=params, scenario_id=scenario_id)
    for mode in suite.modes:
        if mode.id == mode_id:
            return mode
    raise ValueError(f"Modo desconocido: {mode_id}")
