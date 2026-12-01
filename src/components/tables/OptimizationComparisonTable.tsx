import { AUDITED_KPIS, OPTIMIZATION_RESULTS } from '../../data/optimizationResults';
import { formatCurrencyPEN, formatPercent } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

interface OptimizationComparisonTableProps {
  includePercentages?: boolean;
}

export function OptimizationComparisonTable({
  includePercentages = false,
}: OptimizationComparisonTableProps) {
  const optimalMargin = AUDITED_KPIS.optimalIntegerMargin;

  return (
    <Card>
      <CardHeader
        title="Tabla comparativa de modos de solución"
        subtitle="Resultados auditados del modelo matemático para el escenario base del estudio"
      />
      <CardBody className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Modo de solución
                </th>
                <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Naturaleza
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Margen diario
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Vueltas
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Comb. activas
                </th>
                {includePercentages && (
                  <th className="px-5 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Dif. vs. MILP global
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {OPTIMIZATION_RESULTS.map((mode) => {
                const diffPen = mode.dailyContributionMargin - optimalMargin;
                const diffPct = (diffPen / optimalMargin) * 100;

                return (
                  <tr key={mode.id} className="transition-colors hover:bg-[#F8FAFC]/70">
                    <td className="px-5 py-4 align-top">
                      <p className="font-semibold text-[#1D2939]">{mode.name}</p>
                      <p className="mt-0.5 max-w-md text-xs text-[#667085]">{mode.notes}</p>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <Badge variant={mode.natureVariant}>{mode.natureTag}</Badge>
                    </td>
                    <td className="px-4 py-4 text-right align-top font-mono font-semibold text-[#172B46] tabular-nums">
                      {formatCurrencyPEN(mode.dailyContributionMargin)}
                    </td>
                    <td className="px-4 py-4 text-right align-top font-mono text-[#1D2939] tabular-nums">
                      {mode.scheduledRounds !== null ? mode.scheduledRounds : 'No discreto'}
                    </td>
                    <td className="px-4 py-4 text-right align-top font-mono text-[#1D2939] tabular-nums">
                      {mode.activeCombinations !== null ? mode.activeCombinations : 'No discreto'}
                    </td>
                    {includePercentages && (
                      <td className="px-5 py-4 text-right align-top font-mono text-xs tabular-nums">
                        {mode.id === 'milp_global' ? (
                          <span className="font-semibold text-[#168568]">Referencia (0,00 %)</span>
                        ) : (
                          <div>
                            <span
                              className={
                                diffPen > 0
                                  ? 'font-semibold text-[#315C85]'
                                  : 'font-semibold text-[#A86819]'
                              }
                            >
                              {diffPen > 0 ? '+' : '-'}
                              {formatCurrencyPEN(Math.abs(diffPen))}
                            </span>
                            <p className="mt-0.5 text-[#667085]">
                              ({formatPercent(diffPct, 2, true)})
                            </p>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
