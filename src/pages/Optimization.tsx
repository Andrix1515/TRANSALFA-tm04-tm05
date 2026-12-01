import { AlertCircle, Cpu, Play, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { AllocationMatrixTable } from '../components/tables/AllocationMatrixTable';
import { ConstraintVerificationTable } from '../components/tables/ConstraintVerificationTable';
import { OptimizationComparisonTable } from '../components/tables/OptimizationComparisonTable';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { useApiStatus } from '../context/apiStatusStore';
import { STATIC_AUDITED_MODES } from '../data/optimizationResults';
import { fetchAuditedSuite } from '../services/optimizationApi';
import type { OptimizationModeId, SolvedModeResult } from '../types';
import { formatCurrencyPEN, formatNumber } from '../utils/formatters';

export function Optimization() {
  const { status, refreshStatus } = useApiStatus();
  const [modes, setModes] = useState<SolvedModeResult[]>(STATIC_AUDITED_MODES);
  const [selectedModeId, setSelectedModeId] = useState<OptimizationModeId>('milp_global');
  const [loading, setLoading] = useState(false);
  const [executionMs, setExecutionMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runLiveOptimization = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const suite = await fetchAuditedSuite();
      setModes(suite.modes);
      setExecutionMs(suite.executionTimeMs);
      await refreshStatus();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `No se pudo conectar con FastAPI (${err.message}). Se muestran los resultados auditados locales.`
          : 'No se pudo conectar con el servidor FastAPI.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status !== 'online' || executionMs !== null) return;
    let cancelled = false;
    fetchAuditedSuite()
      .then((suite) => {
        if (!cancelled) {
          setModes(suite.modes);
          setExecutionMs(suite.executionTimeMs);
        }
      })
      .catch(() => {
        // Keep static audited reference on transient error
      });
    return () => {
      cancelled = true;
    };
  }, [status, executionMs]);

  const activeMode = modes.find((m) => m.id === selectedModeId) ?? modes[1];
  const lpMode = modes.find((m) => m.id === 'lp_continuo');

  return (
    <div className="space-y-6">
      {/* Header + Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Optimización
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Ejecución y detalle de las tres modalidades de solución LP / MILP (HiGHS)
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <Button
            variant="primary"
            onClick={() => void runLiveOptimization()}
            disabled={loading}
          >
            {loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            {loading ? 'Resolviendo en HiGHS...' : 'Ejecutar optimización (FastAPI / HiGHS)'}
          </Button>
          <span className="text-[11px] text-[#667085]">
            {executionMs !== null
              ? `Última ejecución en vivo: ${executionMs} ms (mip_rel_gap = 0 %)`
              : status === 'online'
                ? 'FastAPI conectado y listo para resolver'
                : 'Inicia FastAPI en puerto 8000 para ejecución en vivo'}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-3 rounded-lg border border-[#D99035]/35 bg-[#FEF6EB] px-4 py-3 text-xs text-[#7A4A0E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D99035]" aria-hidden="true" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Three solution mode cards */}
      <section aria-label="Modalidades de solución" className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {modes.map((mode) => {
          const isSelected = mode.id === selectedModeId;
          return (
            <Card
              key={mode.id}
              className={`flex flex-col justify-between transition-all ${
                isSelected ? 'ring-2 ring-[#315C85]' : ''
              }`}
            >
              <CardBody className="flex h-full flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#172B46]">
                      <Cpu className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <Badge variant={mode.natureVariant}>{mode.natureTag}</Badge>
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-[#1D2939]">{mode.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#667085]">
                    {mode.description}
                  </p>
                </div>

                <div className="space-y-3 border-t border-[#E4E7EC] pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#667085]">Margen de contribución</span>
                    <span className="font-mono text-lg font-bold text-[#172B46] tabular-nums">
                      {mode.dailyContributionMargin !== null
                        ? formatCurrencyPEN(mode.dailyContributionMargin)
                        : '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#667085]">Vueltas programadas</span>
                    <span className="font-mono font-semibold text-[#1D2939] tabular-nums">
                      {mode.scheduledRounds !== null
                        ? `${formatNumber(mode.scheduledRounds)} vueltas`
                        : 'No aplica (solución continua)'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#667085]">Combinaciones activas</span>
                    <span className="font-mono font-semibold text-[#1D2939] tabular-nums">
                      {mode.activeCombinations !== null
                        ? `${mode.activeCombinations} de 12`
                        : 'No aplica (solución continua)'}
                    </span>
                  </div>

                  <Button
                    variant={isSelected ? 'secondary' : 'outline'}
                    className="mt-2 w-full text-xs"
                    onClick={() => setSelectedModeId(mode.id)}
                  >
                    {isSelected ? 'Mostrando detalle de este modo' : 'Inspeccionar X(i,j) y restricciones'}
                  </Button>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </section>

      {/* Allocation Matrix for selected mode */}
      <AllocationMatrixTable mode={activeMode} />

      {/* 16 Constraints Verification Table (when fetched from FastAPI) */}
      {activeMode.constraints.length > 0 && (
        <ConstraintVerificationTable
          constraints={activeMode.constraints}
          modeLabel={activeMode.shortName}
        />
      )}

      {/* Dual diagnostics for LP continuo */}
      {selectedModeId === 'lp_continuo' && lpMode?.dualDiagnostics && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader
              title="Precios sombra (variables duales LP)"
              subtitle="Incremento marginal del margen por unidad adicional de cada restricción activa"
            />
            <CardBody className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                      <th className="px-4 py-2.5 font-semibold text-[#667085] uppercase">#</th>
                      <th className="px-4 py-2.5 font-semibold text-[#667085] uppercase">
                        Restricción
                      </th>
                      <th className="px-4 py-2.5 text-right font-semibold text-[#667085] uppercase">
                        Precio sombra (S/)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EC]">
                    {lpMode.dualDiagnostics.shadowPrices.map((sp) => (
                      <tr key={sp.index} className="hover:bg-[#F8FAFC]/70">
                        <td className="px-4 py-2 font-mono text-[#667085]">{sp.index}</td>
                        <td className="px-4 py-2 text-[#1D2939]">{sp.name}</td>
                        <td className="px-4 py-2 text-right font-mono font-semibold text-[#168568] tabular-nums">
                          {formatNumber(sp.slack, 4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Costos reducidos LP"
              subtitle="Penalización en la función objetivo por forzar una vuelta en variables no básicas"
            />
            <CardBody className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                      <th className="px-4 py-2.5 font-semibold text-[#667085] uppercase">
                        Variable
                      </th>
                      <th className="px-4 py-2.5 font-semibold text-[#667085] uppercase">
                        Vehículo / Ruta-Franja
                      </th>
                      <th className="px-4 py-2.5 text-right font-semibold text-[#667085] uppercase">
                        Costo reducido (S/)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E7EC]">
                    {lpMode.dualDiagnostics.reducedCosts.map((rc) => (
                      <tr key={String(rc.code)} className="hover:bg-[#F8FAFC]/70">
                        <td className="px-4 py-2 font-mono font-semibold text-[#172B46]">
                          {rc.code}
                        </td>
                        <td className="px-4 py-2 text-[#1D2939]">
                          {rc.vehicle} · {rc.combination}
                        </td>
                        <td className="px-4 py-2 text-right font-mono font-semibold text-[#315C85] tabular-nums">
                          {formatNumber(Number(rc.reducedCost), 4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </div>
      )}

      {/* Comparative table */}
      <OptimizationComparisonTable />

      <DisclaimerBanner />
    </div>
  );
}
