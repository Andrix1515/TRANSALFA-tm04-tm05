import { DECISION_VARIABLES_MATRIX } from '../../data/baseData';
import type { VehicleType } from '../../types';
import { formatCurrencyPEN } from '../../utils/formatters';
import { Card, CardBody, CardHeader } from '../ui/Card';

const VEHICLES_ORDER: VehicleType[] = ['County', 'Rosa', 'Coaster'];
const COMBINATIONS_ORDER = ['TM-04 Valle', 'TM-04 Punta', 'TM-05 Valle', 'TM-05 Punta'];

export function DecisionVariablesTable() {
  return (
    <Card>
      <CardHeader
        title="Matriz de variables de decisión X(i,j) y coeficientes unitarios"
        subtitle="12 variables con pasajeros por vuelta Q(i,j), costo variable C(i,j) y margen unitario M(i,j)"
      />
      <CardBody className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Tipo de vehículo (i)
                </th>
                {COMBINATIONS_ORDER.map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {VEHICLES_ORDER.map((vehicle) => (
                <tr key={vehicle} className="transition-colors hover:bg-[#F8FAFC]/70">
                  <td className="px-5 py-4 align-top">
                    <p className="font-semibold text-[#172B46]">{vehicle}</p>
                    <p className="mt-0.5 text-xs text-[#667085]">Flota tipo {vehicle}</p>
                  </td>
                  {COMBINATIONS_ORDER.map((combo) => {
                    const cell = DECISION_VARIABLES_MATRIX.find(
                      (item) => item.vehicle === vehicle && item.combinationLabel === combo,
                    );
                    if (!cell) return null;
                    return (
                      <td key={cell.code} className="px-4 py-4 align-top">
                        <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-block rounded bg-[#172B46] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                              {cell.code}
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-[#168568] tabular-nums">
                              M = {formatCurrencyPEN(cell.marginPerRound)}
                            </span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#475467]">
                            {cell.description}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#E4E7EC] pt-1.5 font-mono text-[11px] text-[#667085] tabular-nums">
                            <span>Q: {cell.passengersPerRound} pax</span>
                            <span>C: {formatCurrencyPEN(cell.variableCostPerRound)}</span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
