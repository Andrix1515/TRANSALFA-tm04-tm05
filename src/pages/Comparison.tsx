import { ArrowRight, Percent, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MarginComparisonChart } from '../components/charts/MarginComparisonChart';
import { RoundsComparisonChart } from '../components/charts/RoundsComparisonChart';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { OptimizationComparisonTable } from '../components/tables/OptimizationComparisonTable';
import { Badge } from '../components/ui/Badge';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { useApiStatus } from '../context/apiStatusStore';
import { BASE_SCENARIO } from '../data/baseData';
import { AUDITED_KPIS, OPTIMIZATION_RESULTS } from '../data/optimizationResults';
import { fetchScenarios } from '../services/optimizationApi';
import type { SavedScenario } from '../types';
import { formatCurrencyPEN, formatPercent } from '../utils/formatters';

export function Comparison() {
  const { status } = useApiStatus();
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);

  useEffect(() => {
    if (status !== 'online') return;
    let cancelled = false;
    fetchScenarios()
      .then((list) => {
        if (!cancelled) setSavedScenarios(list);
      })
      .catch(() => {
        // Ignore when offline
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  const lpMode = OPTIMIZATION_RESULTS[0];
  const milpGlobal = OPTIMIZATION_RESULTS[1];
  const milpSimplificado = OPTIMIZATION_RESULTS[2];

  const gapIndicators = [
    {
      title: 'LP continuo vs. MILP entero global',
      subtitle: 'Costo de integralidad en el modelo base',
      diffCurrency: AUDITED_KPIS.lpGapVsOptimalInteger,
      diffPercent: AUDITED_KPIS.lpGapPercentVsOptimalInteger,
      direction: 'Costo de exigir vueltas enteras',
      icon: TrendingUp,
      accent: 'text-[#315C85] bg-[#315C85]/10',
    },
    {
      title: 'MILP entero global vs. Plan simplificado',
      subtitle: 'Costo económico de reducir de 8 a 6 combinaciones activas',
      diffCurrency: AUDITED_KPIS.differenceVsSimplified,
      diffPercent: AUDITED_KPIS.simplifiedGapPercentVsOptimalInteger,
      direction: 'Diferencia frente al óptimo entero',
      icon: TrendingDown,
      accent: 'text-[#A86819] bg-[#D99035]/12',
    },
    {
      title: 'LP continuo vs. Plan simplificado',
      subtitle: 'Brecha acumulada frente a la cota teórica continua',
      diffCurrency: Number(
        (lpMode.dailyContributionMargin - milpSimplificado.dailyContributionMargin).toFixed(2),
      ),
      diffPercent: AUDITED_KPIS.simplifiedGapPercentVsLp,
      direction: 'Brecha total entre cota y plan compacto',
      icon: Percent,
      accent: 'text-[#172B46] bg-[#172B46]/8',
    },
  ];

  const customScenarios = savedScenarios.filter((s) => !s.isBase);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Comparación de resultados
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Contraste entre el escenario base, las tres modalidades auditadas y escenarios guardados
          </p>
        </div>
        <Badge variant="navy">{BASE_SCENARIO.name}</Badge>
      </div>

      {/* Base scenario reference strip */}
      <Card>
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#315C85] uppercase">
              Referencia principal del escenario base
            </p>
            <p className="mt-1 text-sm font-semibold text-[#1D2939]">
              {milpGlobal.name} ({milpGlobal.scheduledRounds} vueltas ·{' '}
              {milpGlobal.activeCombinations} combinaciones activas)
            </p>
            <p className="mt-0.5 text-xs text-[#667085]">{BASE_SCENARIO.description}</p>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2.5">
            <ArrowRight className="h-4 w-4 text-[#168568]" aria-hidden="true" />
            <div>
              <p className="text-[11px] text-[#667085]">Margen diario base</p>
              <p className="font-mono text-base font-bold text-[#168568] tabular-nums">
                {formatCurrencyPEN(milpGlobal.dailyContributionMargin)}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Percentage difference indicators */}
      <section aria-label="Indicadores de diferencias porcentuales">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {gapIndicators.map((indicator) => {
            const Icon = indicator.icon;
            return (
              <Card key={indicator.title}>
                <CardBody className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1D2939]">{indicator.title}</p>
                      <p className="mt-0.5 text-xs text-[#667085]">{indicator.subtitle}</p>
                    </div>
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${indicator.accent}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-[#F2F4F7] pt-3">
                    <span className="font-mono text-xl font-bold text-[#172B46] tabular-nums">
                      {formatCurrencyPEN(indicator.diffCurrency)}
                    </span>
                    <Badge variant="neutral">{formatPercent(indicator.diffPercent, 2)}</Badge>
                  </div>
                  <p className="text-[11px] text-[#667085]">{indicator.direction}</p>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Charts */}
      <section aria-label="Gráficos comparativos" className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <MarginComparisonChart />
        <RoundsComparisonChart />
      </section>

      {/* Detailed comparative table */}
      <OptimizationComparisonTable includePercentages />

      {/* Custom saved scenarios comparison */}
      {customScenarios.length > 0 && (
        <Card>
          <CardHeader
            title="Comparación con escenarios personalizados guardados"
            subtitle="Diferencias calculadas por el motor HiGHS frente al escenario base (S/ 38 956,28)"
            action={<Badge variant="success">{customScenarios.length} guardados</Badge>}
          />
          <CardBody className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                    <th className="px-5 py-3 font-semibold text-[#667085] uppercase">Escenario</th>
                    <th className="px-4 py-3 text-right font-semibold text-[#667085] uppercase">
                      LP continuo
                    </th>
                    <th className="px-4 py-3 text-right font-semibold text-[#667085] uppercase">
                      MILP global
                    </th>
                    <th className="px-4 py-3 text-right font-semibold text-[#667085] uppercase">
                      Vueltas
                    </th>
                    <th className="px-5 py-3 text-right font-semibold text-[#667085] uppercase">
                      Dif. vs. base
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {customScenarios.map((sc) => {
                    const mg = sc.summary?.milpGlobalMargin ?? null;
                    const diff = mg !== null ? mg - AUDITED_KPIS.optimalIntegerMargin : null;
                    const diffPct =
                      diff !== null ? (diff / AUDITED_KPIS.optimalIntegerMargin) * 100 : null;
                    return (
                      <tr key={sc.id} className="hover:bg-[#F8FAFC]/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#1D2939]">{sc.name}</p>
                          <p className="text-[11px] text-[#667085]">{sc.description}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                          {sc.summary?.lpMargin != null
                            ? formatCurrencyPEN(sc.summary.lpMargin)
                            : 'Infactible'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-[#172B46] tabular-nums">
                          {mg !== null ? formatCurrencyPEN(mg) : 'Infactible'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                          {sc.summary?.milpGlobalRounds ?? '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                          {diff !== null && diffPct !== null ? (
                            <span className={diff >= 0 ? 'text-[#168568]' : 'text-[#A86819]'}>
                              {diff >= 0 ? '+' : '-'}
                              {formatCurrencyPEN(Math.abs(diff))} ({formatPercent(diffPct, 2, true)})
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Criterio de integridad de datos en comparaciones"
          subtitle="Trazabilidad estricta respecto a los resultados auditados del estudio"
        />
        <CardBody className="text-xs leading-relaxed text-[#667085]">
          Los indicadores de vueltas programadas y combinaciones activas se reportan únicamente
          para las soluciones enteras (303 vueltas / 8 combinaciones en MILP global y 302 vueltas / 6
          combinaciones en el plan simplificado). Para la relajación lineal continua (S/ 38 999,16)
          no se consignan ni estiman conteos discretos al no estar definidos en su naturaleza
          fraccionaria.
        </CardBody>
      </Card>

      <DisclaimerBanner />
    </div>
  );
}
