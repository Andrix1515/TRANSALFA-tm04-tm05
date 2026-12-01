import type { SolvedModeResult, VehicleType } from '../../types';
import { formatCurrencyPEN, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

interface AllocationMatrixTableProps {
  mode: SolvedModeResult;
  title?: string;
}

const VEHICLES: VehicleType[] = ['County', 'Rosa', 'Coaster'];
const COMBINATIONS = ['TM-04 Valle', 'TM-04 Punta', 'TM-05 Valle', 'TM-05 Punta'];

export function AllocationMatrixTable({ mode, title }: AllocationMatrixTableProps) {
  if (!mode.feasible) {
    return (
      <Card>
        <CardHeader title={title ?? `Asignación de vueltas — ${mode.shortName}`} />
        <CardBody className="text-xs text-[#A86819]">{mode.statusMessage}</CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title={title ?? `Vector solución X(i,j) — ${mode.name}`}
        subtitle={mode.statusMessage}
        action={<Badge variant={mode.natureVariant}>{mode.natureTag}</Badge>}
      />
      <CardBody className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Vehículo
                </th>
                {COMBINATIONS.map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase"
                  >
                    {col}
                  </th>
                ))}
                <th className="px-5 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Total vehículo
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {VEHICLES.map((veh) => {
                const rowItems = COMBINATIONS.map((combo) =>
                  mode.allocations.find(
                    (a) => a.vehicle === veh && a.combinationLabel === combo,
                  ),
                );
                const rowSum = rowItems.reduce((acc, item) => acc + (item?.rounds ?? 0), 0);
                return (
                  <tr key={veh} className="hover:bg-[#F8FAFC]/70">
                    <td className="px-5 py-3.5 font-semibold text-[#172B46]">{veh}</td>
                    {rowItems.map((item, idx) => {
                      const val = item?.rounds ?? 0;
                      const isActive = val > 1e-6;
                      return (
                        <td key={COMBINATIONS[idx]} className="px-4 py-3.5 text-right">
                          {isActive ? (
                            <div>
                              <span className="font-mono font-bold text-[#172B46] tabular-nums">
                                {mode.isIntegerSolution
                                  ? formatNumber(val, 0)
                                  : formatNumber(val, 2)}
                              </span>
                              {item && (
                                <p className="font-mono text-[10px] text-[#168568] tabular-nums">
                                  {formatCurrencyPEN(val * item.marginPerRound, 0)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="font-mono text-xs text-[#98A2B3]">0</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#1D2939] tabular-nums">
                      {mode.isIntegerSolution ? formatNumber(rowSum, 0) : formatNumber(rowSum, 2)}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#F8FAFC] font-semibold text-[#172B46]">
                <td className="px-5 py-3.5">Total ruta-franja</td>
                {COMBINATIONS.map((combo) => {
                  const colSum = mode.allocations
                    .filter((a) => a.combinationLabel === combo)
                    .reduce((acc, a) => acc + a.rounds, 0);
                  return (
                    <td key={combo} className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {mode.isIntegerSolution ? formatNumber(colSum, 0) : formatNumber(colSum, 2)}
                    </td>
                  );
                })}
                <td className="px-5 py-3.5 text-right font-mono text-[#168568] tabular-nums">
                  {mode.dailyContributionMargin !== null
                    ? formatCurrencyPEN(mode.dailyContributionMargin)
                    : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
