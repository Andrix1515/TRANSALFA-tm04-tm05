import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { AllocationMatrixTable } from '../components/tables/AllocationMatrixTable';
import { ConstraintVerificationTable } from '../components/tables/ConstraintVerificationTable';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { useApiStatus } from '../context/apiStatusStore';
import { BASE_MODEL_PARAMETERS } from '../data/baseData';
import { AUDITED_KPIS } from '../data/optimizationResults';
import {
  createSavedScenario,
  deleteSavedScenario,
  fetchScenarios,
  solveOptimizationSuite,
} from '../services/optimizationApi';
import type { ModelParameters, SavedScenario, SolveSuiteResponse } from '../types';
import { formatCurrencyPEN, formatNumber, formatPercent } from '../utils/formatters';

interface NumericFieldProps {
  id: string;
  label: string;
  value: number;
  unit: string;
  helper: string;
  step?: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

function NumericField({
  id,
  label,
  value,
  unit,
  helper,
  step = 1,
  min = 0,
  max,
  onChange,
}: NumericFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-[#1D2939]">
          {label}
        </label>
        <span className="text-[11px] font-medium text-[#667085]">{unit}</span>
      </div>
      <input
        id={id}
        type="number"
        value={Number.isNaN(value) ? '' : value}
        step={step}
        min={min}
        max={max}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full rounded-lg border border-[#E4E7EC] bg-white px-3 py-2 font-mono text-sm text-[#1D2939] tabular-nums transition-colors focus:border-[#315C85] focus:ring-2 focus:ring-[#315C85]/20 focus:outline-none"
      />
      <p className="text-[11px] text-[#667085]">{helper}</p>
    </div>
  );
}

export function Simulator() {
  const { status, refreshStatus } = useApiStatus();
  const [params, setParams] = useState<ModelParameters>(() =>
    structuredClone(BASE_MODEL_PARAMETERS),
  );
  const [simResult, setSimResult] = useState<SolveSuiteResponse | null>(null);
  const [solving, setSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);

  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [showSaveBox, setShowSaveBox] = useState(false);
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioDesc, setScenarioDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const isModifiedFromBase = useMemo(
    () => JSON.stringify(params) !== JSON.stringify(BASE_MODEL_PARAMETERS),
    [params],
  );

  useEffect(() => {
    if (status !== 'online') return;
    let cancelled = false;
    fetchScenarios()
      .then((list) => {
        if (!cancelled) setSavedScenarios(list);
      })
      .catch(() => {
        // Backend offline
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  const handleResetBase = () => {
    setParams(structuredClone(BASE_MODEL_PARAMETERS));
    setSimResult(null);
    setSolveError(null);
  };

  const handleRunSimulation = async () => {
    setSolving(true);
    setSolveError(null);
    try {
      const response = await solveOptimizationSuite(params, 'simulador-live');
      setSimResult(response);
      await refreshStatus();
    } catch (err) {
      setSolveError(
        err instanceof Error
          ? `Error al conectar con FastAPI: ${err.message}. Verifica que uvicorn esté ejecutándose en el puerto 8000.`
          : 'No se pudo ejecutar la simulación contra FastAPI.',
      );
    } finally {
      setSolving(false);
    }
  };

  const handleSaveScenario = async () => {
    if (!scenarioName.trim()) return;
    setSaving(true);
    setSolveError(null);
    try {
      const created = await createSavedScenario({
        name: scenarioName.trim(),
        description: scenarioDesc.trim(),
        parameters: params,
      });
      setSavedScenarios((prev) => [...prev, created]);
      setScenarioName('');
      setScenarioDesc('');
      setShowSaveBox(false);
    } catch (err) {
      setSolveError(
        err instanceof Error ? err.message : 'No se pudo guardar el escenario en FastAPI.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteScenario = async (id: string) => {
    try {
      await deleteSavedScenario(id);
      setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : 'No se pudo eliminar el escenario.');
    }
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    setParams(structuredClone(scenario.parameters));
    setSimResult(null);
    setSolveError(null);
  };

  const milpGlobalResult = simResult?.modes.find((m) => m.id === 'milp_global');
  const lpResult = simResult?.modes.find((m) => m.id === 'lp_continuo');
  const milpSimpResult = simResult?.modes.find((m) => m.id === 'milp_simplificado');

  const deltaVsBase =
    milpGlobalResult?.feasible && milpGlobalResult.dailyContributionMargin !== null
      ? milpGlobalResult.dailyContributionMargin - AUDITED_KPIS.optimalIntegerMargin
      : null;
  const deltaPct =
    deltaVsBase !== null ? (deltaVsBase / AUDITED_KPIS.optimalIntegerMargin) * 100 : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
              Simulador de escenarios
            </h2>
            <Badge variant={isModifiedFromBase ? 'warning' : 'navy'}>
              {isModifiedFromBase ? 'Parámetros personalizados' : 'Escenario base'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[#667085]">
            Simulación en vivo con motor LP / MILP HiGHS vía FastAPI y gestión de escenarios
            guardados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={handleResetBase}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Restablecer base
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowSaveBox((prev) => !prev)}
            disabled={status !== 'online'}
            title={
              status !== 'online'
                ? 'Requiere conexión con FastAPI para persistir escenarios'
                : 'Guardar escenario actual'
            }
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Guardar escenario
          </Button>
          <Button
            variant="primary"
            onClick={() => void handleRunSimulation()}
            disabled={solving}
          >
            {solving ? (
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            {solving ? 'Optimizando...' : 'Ejecutar simulación'}
          </Button>
        </div>
      </div>

      {/* Save scenario inline bar */}
      {showSaveBox && (
        <Card>
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <label htmlFor="sc-name" className="text-xs font-medium text-[#1D2939]">
                Nombre del escenario
              </label>
              <input
                id="sc-name"
                type="text"
                placeholder="Ej. Diésel S/ 22 + 10 % demanda punta"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                className="w-full rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm focus:border-[#315C85] focus:outline-none"
              />
            </div>
            <div className="flex-1 space-y-1">
              <label htmlFor="sc-desc" className="text-xs font-medium text-[#1D2939]">
                Descripción breve (opcional)
              </label>
              <input
                id="sc-desc"
                type="text"
                placeholder="Análisis de sensibilidad operativa"
                value={scenarioDesc}
                onChange={(e) => setScenarioDesc(e.target.value)}
                className="w-full rounded-lg border border-[#E4E7EC] px-3 py-2 text-sm focus:border-[#315C85] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="primary"
                disabled={saving || scenarioName.trim().length < 2}
                onClick={() => void handleSaveScenario()}
              >
                {saving ? 'Guardando...' : 'Confirmar'}
              </Button>
              <Button variant="ghost" onClick={() => setShowSaveBox(false)}>
                Cancelar
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {solveError && (
        <div className="flex items-start gap-3 rounded-lg border border-[#D99035]/35 bg-[#FEF6EB] px-4 py-3 text-xs text-[#7A4A0E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D99035]" aria-hidden="true" />
          <p>{solveError}</p>
        </div>
      )}

      {/* Parameter groups + Live Results Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          {/* Fleet */}
          <Card>
            <CardHeader
              title="Flota vehicular disponible"
              subtitle="Cantidad máxima de unidades operativas por tipología"
            />
            <CardBody>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <NumericField
                  id="fleet-county"
                  label="Cantidad de County"
                  value={params.fleet.countyUnits}
                  unit="unidades"
                  helper="Base: 40 unidades (31 plazas)"
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      fleet: { ...prev.fleet, countyUnits: val },
                    }))
                  }
                />
                <NumericField
                  id="fleet-rosa"
                  label="Cantidad de Rosa"
                  value={params.fleet.rosaUnits}
                  unit="unidades"
                  helper="Base: 28 unidades (29 plazas)"
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      fleet: { ...prev.fleet, rosaUnits: val },
                    }))
                  }
                />
                <NumericField
                  id="fleet-coaster"
                  label="Cantidad de Coaster"
                  value={params.fleet.coasterUnits}
                  unit="unidades"
                  helper="Base: 22 unidades (29 plazas)"
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      fleet: { ...prev.fleet, coasterUnits: val },
                    }))
                  }
                />
              </div>
            </CardBody>
          </Card>

          {/* Fuel & Fares */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader
                title="Combustible"
                subtitle="Costo unitario de referencia por galón"
              />
              <CardBody>
                <NumericField
                  id="fuel-price"
                  label="Precio por galón"
                  value={params.fuel.pricePerGallon}
                  unit="S/ / galón"
                  helper="Base del estudio: S/ 20 por galón"
                  step={0.5}
                  min={0.5}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      fuel: { ...prev.fuel, pricePerGallon: val },
                    }))
                  }
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Estructura tarifaria"
                subtitle="Tarifas por pasajero y participación estudiantil"
              />
              <CardBody className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <NumericField
                    id="fare-general"
                    label="Tarifa general"
                    value={params.fares.general}
                    unit="S/"
                    helper="Base: S/ 2"
                    step={0.5}
                    onChange={(val) =>
                      setParams((prev) => ({
                        ...prev,
                        fares: { ...prev.fares, general: val },
                      }))
                    }
                  />
                  <NumericField
                    id="fare-student"
                    label="Tarifa estudiante"
                    value={params.fares.student}
                    unit="S/"
                    helper="Base: S/ 1"
                    step={0.5}
                    onChange={(val) =>
                      setParams((prev) => ({
                        ...prev,
                        fares: { ...prev.fares, student: val },
                      }))
                    }
                  />
                </div>
                <NumericField
                  id="fare-student-share"
                  label="Porcentaje de estudiantes"
                  value={params.fares.studentSharePercent}
                  unit="%"
                  helper="Proporción estimada en el estudio: 30 %"
                  max={100}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      fares: { ...prev.fares, studentSharePercent: val },
                    }))
                  }
                />
              </CardBody>
            </Card>
          </div>

          {/* Resources */}
          <Card>
            <CardHeader
              title="Recursos operativos y financieros"
              subtitle="Ventanas horarias, disponibilidad de conductores y techo presupuestario"
            />
            <CardBody>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <NumericField
                  id="res-valley-hours"
                  label="Horas disp. Valle"
                  value={params.resources.valleyHours}
                  unit="horas"
                  helper="Base: 9 h diarias"
                  min={1}
                  max={24}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      resources: { ...prev.resources, valleyHours: val },
                    }))
                  }
                />
                <NumericField
                  id="res-peak-hours"
                  label="Horas disp. Punta"
                  value={params.resources.peakHours}
                  unit="horas"
                  helper="Base: 5 h diarias"
                  min={1}
                  max={24}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      resources: { ...prev.resources, peakHours: val },
                    }))
                  }
                />
                <NumericField
                  id="res-driver-hours"
                  label="Horas de conductor"
                  value={params.resources.driverHours}
                  unit="horas/día"
                  helper="Base: 800 h diarias"
                  min={1}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      resources: { ...prev.resources, driverHours: val },
                    }))
                  }
                />
                <NumericField
                  id="res-budget"
                  label="Caja disponible"
                  value={params.resources.availableBudget}
                  unit="S/ / día"
                  helper="Base: S/ 17 800"
                  step={100}
                  min={1}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      resources: { ...prev.resources, availableBudget: val },
                    }))
                  }
                />
              </div>
            </CardBody>
          </Card>

          {/* Demand */}
          <Card>
            <CardHeader
              title="Demanda máxima por ruta y franja"
              subtitle="Límites superiores de pasajeros diarios por corredor y periodo"
            />
            <CardBody>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <NumericField
                  id="dem-tm04-valle"
                  label="TM-04 Valle"
                  value={params.demand.tm04Valley}
                  unit="pax"
                  helper="Base: 7 000 pasajeros"
                  step={100}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      demand: { ...prev.demand, tm04Valley: val },
                    }))
                  }
                />
                <NumericField
                  id="dem-tm04-punta"
                  label="TM-04 Punta"
                  value={params.demand.tm04Peak}
                  unit="pax"
                  helper="Base: 12 500 pasajeros"
                  step={100}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      demand: { ...prev.demand, tm04Peak: val },
                    }))
                  }
                />
                <NumericField
                  id="dem-tm05-valle"
                  label="TM-05 Valle"
                  value={params.demand.tm05Valley}
                  unit="pax"
                  helper="Base: 8 000 pasajeros"
                  step={100}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      demand: { ...prev.demand, tm05Valley: val },
                    }))
                  }
                />
                <NumericField
                  id="dem-tm05-punta"
                  label="TM-05 Punta"
                  value={params.demand.tm05Peak}
                  unit="pax"
                  helper="Base: 10 500 pasajeros"
                  step={100}
                  onChange={(val) =>
                    setParams((prev) => ({
                      ...prev,
                      demand: { ...prev.demand, tm05Peak: val },
                    }))
                  }
                />
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Live Simulation Results Panel + Saved Scenarios */}
        <div className="space-y-6 xl:col-span-4">
          <Card>
            <CardHeader
              title="Resultados de simulación"
              subtitle={
                simResult
                  ? `Resuelto en ${simResult.executionTimeMs} ms · Tarifa prom. ${formatCurrencyPEN(simResult.weightedFare)}`
                  : 'Motor HiGHS vía FastAPI'
              }
              action={
                <Badge variant={simResult ? 'success' : 'pending'}>
                  {simResult ? 'Calculado' : 'En espera'}
                </Badge>
              }
            />
            <CardBody className="space-y-4">
              {!simResult ? (
                <div className="rounded-lg border border-dashed border-[#D0D5DD] bg-[#F8FAFC] p-4 text-center">
                  <SlidersHorizontal
                    className="mx-auto h-7 w-7 text-[#315C85]"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm font-semibold text-[#1D2939]">
                    Listo para optimizar escenario
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#667085]">
                    Ajusta los parámetros que desees evaluar y presiona{' '}
                    <strong className="text-[#1D2939]">Ejecutar simulación</strong> para resolver LP
                    y MILP en FastAPI.
                  </p>
                </div>
              ) : milpGlobalResult && !milpGlobalResult.feasible ? (
                <div className="rounded-lg border border-[#D99035]/40 bg-[#FEF6EB] p-4 text-xs text-[#7A4A0E]">
                  <p className="font-semibold">Escenario infactible</p>
                  <p className="mt-1 leading-relaxed">{milpGlobalResult.statusMessage}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg border border-[#168568]/25 bg-[#168568]/6 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#168568]">
                        MILP entero global simulado
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-[#168568]" aria-hidden="true" />
                    </div>
                    <p className="mt-1 font-mono text-2xl font-bold text-[#172B46] tabular-nums">
                      {milpGlobalResult?.dailyContributionMargin !== null &&
                      milpGlobalResult?.dailyContributionMargin !== undefined
                        ? formatCurrencyPEN(milpGlobalResult.dailyContributionMargin)
                        : '—'}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-[#475467]">
                      <span>
                        Vueltas:{' '}
                        <strong className="font-mono tabular-nums">
                          {milpGlobalResult?.scheduledRounds ?? '—'}
                        </strong>
                      </span>
                      <span>
                        Combinaciones:{' '}
                        <strong className="font-mono tabular-nums">
                          {milpGlobalResult?.activeCombinations ?? '—'} / 12
                        </strong>
                      </span>
                    </div>
                  </div>

                  {deltaVsBase !== null && deltaPct !== null && (
                    <div className="flex items-center justify-between rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                      <span className="text-[#667085]">Variación vs. base:</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          deltaVsBase >= 0 ? 'text-[#168568]' : 'text-[#A86819]'
                        }`}
                      >
                        {deltaVsBase >= 0 ? '+' : '-'}
                        {formatCurrencyPEN(Math.abs(deltaVsBase))} ({formatPercent(deltaPct, 2, true)})
                      </span>
                    </div>
                  )}

                  <div className="space-y-2 border-t border-[#E4E7EC] pt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#667085]">LP continuo:</span>
                      <span className="font-mono font-semibold text-[#315C85] tabular-nums">
                        {lpResult?.feasible && lpResult.dailyContributionMargin !== null
                          ? formatCurrencyPEN(lpResult.dailyContributionMargin)
                          : 'Infactible'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#667085]">MILP simplificado:</span>
                      <span className="font-mono font-semibold text-[#A86819] tabular-nums">
                        {milpSimpResult?.feasible && milpSimpResult.dailyContributionMargin !== null
                          ? `${formatCurrencyPEN(milpSimpResult.dailyContributionMargin)} (${milpSimpResult.scheduledRounds} v.)`
                          : 'Infactible'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 text-xs">
                <p className="font-semibold text-[#172B46]">Referencia auditada base (MILP)</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[#667085]">Margen diario:</span>
                  <span className="font-mono font-semibold text-[#168568] tabular-nums">
                    {formatCurrencyPEN(AUDITED_KPIS.optimalIntegerMargin)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[#667085]">Vueltas / Comb.:</span>
                  <span className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(AUDITED_KPIS.scheduledRoundsOptimal)} /{' '}
                    {AUDITED_KPIS.activeCombinationsOptimal}
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Saved scenarios card */}
          <Card>
            <CardHeader
              title="Escenarios guardados"
              subtitle={
                status === 'online'
                  ? 'Almacenados en backend FastAPI'
                  : 'Disponible cuando FastAPI está activo'
              }
            />
            <CardBody className="space-y-2.5">
              {savedScenarios.length === 0 ? (
                <p className="text-xs text-[#667085]">
                  {status === 'online'
                    ? 'No hay escenarios guardados aún.'
                    : 'Conecta FastAPI para consultar y guardar escenarios.'}
                </p>
              ) : (
                savedScenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-semibold text-[#1D2939]">{sc.name}</p>
                        {sc.isBase && <Badge variant="navy">Base</Badge>}
                      </div>
                      {sc.summary?.milpGlobalMargin != null && (
                        <p className="mt-1 font-mono text-[11px] text-[#168568] tabular-nums">
                          MILP: {formatCurrencyPEN(sc.summary.milpGlobalMargin)} (
                          {sc.summary.milpGlobalRounds} v.)
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleLoadScenario(sc)}
                        title="Cargar parámetros en simulador"
                        className="rounded p-1.5 text-[#315C85] hover:bg-white"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </button>
                      {!sc.isBase && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteScenario(sc.id)}
                          title="Eliminar escenario"
                          className="rounded p-1.5 text-[#667085] hover:bg-white hover:text-[#B42318]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Live Assignment Matrix & 16-constraint table after simulation */}
      {milpGlobalResult && milpGlobalResult.feasible && (
        <div className="space-y-6">
          <AllocationMatrixTable
            mode={milpGlobalResult}
            title="Asignación óptima simulada X(i,j) — MILP entero global"
          />
          {milpGlobalResult.constraints.length > 0 && (
            <ConstraintVerificationTable
              constraints={milpGlobalResult.constraints}
              modeLabel="Escenario simulado (MILP global)"
            />
          )}
        </div>
      )}

      <DisclaimerBanner />
    </div>
  );
}
