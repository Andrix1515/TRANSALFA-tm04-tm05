import {
  ArrowDownUp,
  CalendarClock,
  DollarSign,
  GitBranch,
  Repeat,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FleetDistributionChart } from '../components/charts/FleetDistributionChart';
import { MarginComparisonChart } from '../components/charts/MarginComparisonChart';
import { RouteDemandChart } from '../components/charts/RouteDemandChart';
import { TimeBandComparisonChart } from '../components/charts/TimeBandComparisonChart';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { KpiCard } from '../components/dashboard/KpiCard';
import { ModelSummaryCard } from '../components/dashboard/ModelSummaryCard';
import { Badge } from '../components/ui/Badge';
import { useApiStatus } from '../context/apiStatusStore';
import { STUDY_METADATA } from '../data/baseData';
import { AUDITED_KPIS, STATIC_AUDITED_MODES } from '../data/optimizationResults';
import { fetchAuditedSuite } from '../services/optimizationApi';
import type { SolvedModeResult } from '../types';
import { formatCurrencyPEN, formatNumber } from '../utils/formatters';

export function Dashboard() {
  const { status } = useApiStatus();
  const [modes, setModes] = useState<SolvedModeResult[]>(STATIC_AUDITED_MODES);
  const [executionMs, setExecutionMs] = useState<number | null>(null);

  useEffect(() => {
    if (status !== 'online') return;
    let cancelled = false;
    fetchAuditedSuite()
      .then((res) => {
        if (!cancelled) {
          setModes(res.modes);
          setExecutionMs(res.executionTimeMs);
        }
      })
      .catch(() => {
        // Keep static audited reference on transient error
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  const milpGlobal = modes.find((m) => m.id === 'milp_global') ?? STATIC_AUDITED_MODES[1];
  const milpSimplificado =
    modes.find((m) => m.id === 'milp_simplificado') ?? STATIC_AUDITED_MODES[2];

  const optimalMargin = milpGlobal.dailyContributionMargin ?? AUDITED_KPIS.optimalIntegerMargin;
  const scheduledRounds = milpGlobal.scheduledRounds ?? AUDITED_KPIS.scheduledRoundsOptimal;
  const activeCombos = milpGlobal.activeCombinations ?? AUDITED_KPIS.activeCombinationsOptimal;
  const diffVsSimplified =
    milpGlobal.dailyContributionMargin !== null &&
    milpSimplificado.dailyContributionMargin !== null
      ? Number(
          (milpGlobal.dailyContributionMargin - milpSimplificado.dailyContributionMargin).toFixed(
            2,
          ),
        )
      : AUDITED_KPIS.differenceVsSimplified;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Dashboard
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Resumen de la programación operativa de la flota
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="navy">Escenario: {STUDY_METADATA.scenarioLabel}</Badge>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E7EC] bg-white px-2.5 py-1 text-xs text-[#667085]">
            <CalendarClock className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
            {executionMs !== null
              ? `Sincronizado con FastAPI (${executionMs} ms)`
              : STUDY_METADATA.lastUpdateLabel}
          </span>
        </div>
      </div>

      {/* KPI cards */}
      <section aria-label="Indicadores clave de optimización">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Margen de contribución óptimo entero"
            value={formatCurrencyPEN(optimalMargin)}
            helperText="MILP entero global (diario)"
            badgeText={status === 'online' ? 'HiGHS en vivo' : 'Auditado'}
            icon={DollarSign}
            accent="emerald"
          />
          <KpiCard
            label="Vueltas programadas"
            value={formatNumber(scheduledRounds)}
            helperText="Total diario en solución MILP global"
            badgeText={`${milpSimplificado.scheduledRounds ?? 302} en simplificado`}
            icon={Repeat}
            accent="navy"
          />
          <KpiCard
            label="Combinaciones activas"
            value={formatNumber(activeCombos)}
            helperText="De 12 variables de decisión X(i,j)"
            badgeText={`${milpSimplificado.activeCombinations ?? 6} en simplificado`}
            icon={GitBranch}
            accent="steel"
          />
          <KpiCard
            label="Diferencia frente al plan simplificado"
            value={formatCurrencyPEN(diffVsSimplified)}
            helperText="Brecha diaria MILP global vs. simplificado"
            badgeText="0,20 %"
            icon={ArrowDownUp}
            accent="amber"
          />
        </div>
      </section>

      {/* Primary & secondary charts */}
      <section aria-label="Visualizaciones analíticas" className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <MarginComparisonChart
          modes={modes}
          badgeLabel={status === 'online' ? 'FastAPI / HiGHS' : 'Valores auditados'}
        />
        <FleetDistributionChart milpMode={milpGlobal} />
        <RouteDemandChart milpMode={milpGlobal} />
        <TimeBandComparisonChart milpMode={milpGlobal} />
      </section>

      {/* Model structural summary */}
      <ModelSummaryCard />

      {/* Study disclaimer */}
      <DisclaimerBanner />
    </div>
  );
}
