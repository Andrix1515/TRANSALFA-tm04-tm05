import { ROUTE_TIME_BAND_COMBINATIONS } from '../../data/baseData';
import { formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card, CardBody, CardHeader } from '../ui/Card';

export function RoutesScheduleTable() {
  return (
    <Card>
      <CardHeader
        title="Matriz operativa por combinación ruta-franja"
        subtitle="Parámetros definitivos del modelo LINGO / Python para TM-04 y TM-05 en Valle y Punta"
      />
      <CardBody className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Combinación
                </th>
                <th className="px-4 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Franja
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Horas disp.
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Distancia
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Velocidad
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Duración calc.
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Rotación
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Demanda máx.
                </th>
                <th className="px-5 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                  Frec. mínima
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {ROUTE_TIME_BAND_COMBINATIONS.map((combo) => (
                <tr key={combo.id} className="transition-colors hover:bg-[#F8FAFC]/70">
                  <td className="px-5 py-4">
                    <span className="font-semibold text-[#172B46]">{combo.label}</span>
                    <span className="ml-2 font-mono text-xs text-[#667085]">({combo.routeKey})</span>
                  </td>
                  <td className="px-4 py-4">
                    <Badge variant={combo.timeBandId === 'Punta' ? 'warning' : 'info'}>
                      {combo.timeBandId}
                    </Badge>
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-[#1D2939] tabular-nums">
                    {combo.availableHours} h
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-[#1D2939] tabular-nums">
                    {combo.modeledDistanceKm} km
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-[#1D2939] tabular-nums">
                    {combo.assumedAvgSpeedKmH} km/h
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-[#1D2939] tabular-nums">
                    {formatNumber(combo.calculatedDurationHours, 2)} h ({Math.round(combo.calculatedDurationMin)} min)
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-[#1D2939] tabular-nums">
                    {formatNumber(combo.rotationFactor, 1)}×
                  </td>
                  <td className="px-4 py-4 text-right font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(combo.maxDemand)} pax
                  </td>
                  <td className="px-5 py-4 text-right font-mono font-semibold text-[#168568] tabular-nums">
                    {combo.minFrequencyRounds} vueltas
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
}
