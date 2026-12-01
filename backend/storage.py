from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

from .schemas import ModelParametersSchema, SavedScenario, SavedScenarioCreate
from .solver import solve_suite

DATA_DIR = Path(__file__).resolve().parent / "data"
SCENARIOS_FILE = DATA_DIR / "scenarios.json"


def _base_scenario() -> SavedScenario:
    base_params = ModelParametersSchema()
    suite = solve_suite(base_params, scenario_id="base-estudio")
    milp_global = next((m for m in suite.modes if m.id == "milp_global"), None)
    lp_mode = next((m for m in suite.modes if m.id == "lp_continuo"), None)
    milp_simp = next((m for m in suite.modes if m.id == "milp_simplificado"), None)

    return SavedScenario(
        id="base-estudio",
        name="Escenario Base del Estudio",
        description="Configuración de referencia auditada con parámetros públicos, observaciones de campo y estimaciones académicas.",
        isBase=True,
        createdAtIso="2026-01-01T00:00:00Z",
        parameters=base_params,
        summary={
            "lpMargin": lp_mode.dailyContributionMargin if lp_mode else None,
            "milpGlobalMargin": milp_global.dailyContributionMargin if milp_global else None,
            "milpGlobalRounds": milp_global.scheduledRounds if milp_global else None,
            "milpGlobalActive": milp_global.activeCombinations if milp_global else None,
            "milpSimplifiedMargin": milp_simp.dailyContributionMargin if milp_simp else None,
            "milpSimplifiedRounds": milp_simp.scheduledRounds if milp_simp else None,
        },
    )


def _read_custom_scenarios() -> list[SavedScenario]:
    if not SCENARIOS_FILE.exists():
        return []
    raw = json.loads(SCENARIOS_FILE.read_text(encoding="utf-8"))
    return [SavedScenario.model_validate(item) for item in raw]


def _write_custom_scenarios(items: list[SavedScenario]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    payload = [item.model_dump() for item in items]
    SCENARIOS_FILE.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")


def list_scenarios() -> list[SavedScenario]:
    return [_base_scenario(), *_read_custom_scenarios()]


def create_scenario(payload: SavedScenarioCreate) -> SavedScenario:
    scenario_id = f"esc-{uuid.uuid4().hex[:8]}"
    suite = solve_suite(payload.parameters, scenario_id=scenario_id)
    lp_mode = next((m for m in suite.modes if m.id == "lp_continuo"), None)
    milp_global = next((m for m in suite.modes if m.id == "milp_global"), None)
    milp_simp = next((m for m in suite.modes if m.id == "milp_simplificado"), None)

    new_item = SavedScenario(
        id=scenario_id,
        name=payload.name.strip(),
        description=payload.description.strip()
        or "Escenario personalizado evaluado con el motor LP/MILP HiGHS.",
        isBase=False,
        createdAtIso=datetime.now(timezone.utc).isoformat(),
        parameters=payload.parameters,
        summary={
            "lpMargin": lp_mode.dailyContributionMargin if lp_mode and lp_mode.feasible else None,
            "milpGlobalMargin": (
                milp_global.dailyContributionMargin if milp_global and milp_global.feasible else None
            ),
            "milpGlobalRounds": (
                milp_global.scheduledRounds if milp_global and milp_global.feasible else None
            ),
            "milpGlobalActive": (
                milp_global.activeCombinations if milp_global and milp_global.feasible else None
            ),
            "milpSimplifiedMargin": (
                milp_simp.dailyContributionMargin if milp_simp and milp_simp.feasible else None
            ),
            "milpSimplifiedRounds": (
                milp_simp.scheduledRounds if milp_simp and milp_simp.feasible else None
            ),
        },
    )

    existing = _read_custom_scenarios()
    existing.append(new_item)
    _write_custom_scenarios(existing)
    return new_item


def delete_scenario(scenario_id: str) -> bool:
    if scenario_id == "base-estudio":
        return False
    existing = _read_custom_scenarios()
    filtered = [item for item in existing if item.id != scenario_id]
    if len(filtered) == len(existing):
        return False
    _write_custom_scenarios(filtered)
    return True
