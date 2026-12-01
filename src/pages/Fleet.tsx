import { Bus, Fuel, Users, Wrench } from 'lucide-react';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { Badge } from '../components/ui/Badge';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { TOTAL_FLEET_SEATS, TOTAL_FLEET_UNITS, VEHICLES } from '../data/baseData';
import { formatCurrencyPEN, formatNumber, formatPercent } from '../utils/formatters';

export function Fleet() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Flota vehicular
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Características técnicas y costos unitarios de mantenimiento de las tres tipologías
            operativas
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="navy">{TOTAL_FLEET_UNITS} unidades totales</Badge>
          <Badge variant="info">{formatNumber(TOTAL_FLEET_SEATS)} plazas agregadas</Badge>
        </div>
      </div>

      {/* 3 Vehicle Cards */}
      <section aria-label="Tipologías de flota" className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {VEHICLES.map((vehicle) => (
          <Card key={vehicle.id} className="overflow-hidden">
            {/* Schematic technical header (no fake photos) */}
            <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#F8FAFC] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#172B46]/15 bg-[#172B46] text-white">
                  <Bus className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#1D2939]">{vehicle.name}</h3>
                  <p className="text-xs text-[#667085]">{vehicle.manufacturerRef}</p>
                </div>
              </div>
              <Badge variant="navy">{vehicle.units} unidades</Badge>
            </div>

            <CardBody className="space-y-4">
              {/* Share bar */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#667085]">Participación en flota total</span>
                  <span className="font-mono font-semibold text-[#172B46] tabular-nums">
                    {formatPercent(vehicle.unitSharePercent, 1)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F3F5F8]">
                  <div
                    className="h-full rounded-full bg-[#315C85]"
                    style={{ width: `${vehicle.unitSharePercent}%` }}
                  />
                </div>
              </div>

              {/* Technical metrics */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-lg border border-[#E4E7EC] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#667085]">
                    <Users className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
                    Capacidad
                  </div>
                  <p className="mt-1 font-mono text-base font-bold text-[#1D2939] tabular-nums">
                    {vehicle.capacitySeats} plazas
                  </p>
                </div>

                <div className="rounded-lg border border-[#E4E7EC] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#667085]">
                    <Fuel className="h-3.5 w-3.5 text-[#168568]" aria-hidden="true" />
                    Rendimiento
                  </div>
                  <p className="mt-1 font-mono text-base font-bold text-[#1D2939] tabular-nums">
                    {vehicle.fuelEfficiencyKmPerGal} km/galón
                  </p>
                </div>

                <div className="col-span-2 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-[#475467]">
                      <Wrench className="h-3.5 w-3.5 text-[#D99035]" aria-hidden="true" />
                      Costo de mantenimiento
                    </span>
                    <span className="font-mono text-sm font-bold text-[#172B46] tabular-nums">
                      {formatCurrencyPEN(vehicle.maintenanceCostPerKm)} / km
                    </span>
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        ))}
      </section>

      {/* Consolidated Fleet Table */}
      <Card>
        <CardHeader
          title="Resumen técnico consolidado de flota"
          subtitle="Comparación de capacidad, consumo y mantenimiento por tipología"
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                  <th className="px-5 py-3 text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Vehículo
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Unidades
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Plazas / unidad
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Plazas totales
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Rendimiento
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold tracking-wider text-[#667085] uppercase">
                    Mantenimiento
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {VEHICLES.map((v) => (
                  <tr key={v.id} className="hover:bg-[#F8FAFC]/70">
                    <td className="px-5 py-3.5 font-semibold text-[#172B46]">{v.name}</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">{v.units}</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {v.capacitySeats}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {formatNumber(v.totalSeats)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {v.fuelEfficiencyKmPerGal} km/galón
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#1D2939] tabular-nums">
                      {formatCurrencyPEN(v.maintenanceCostPerKm)}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#F8FAFC] font-semibold text-[#172B46]">
                  <td className="px-5 py-3.5">Total flota</td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {TOTAL_FLEET_UNITS}
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs text-[#667085]">—</td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                    {formatNumber(TOTAL_FLEET_SEATS)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs text-[#667085]">—</td>
                  <td className="px-5 py-3.5 text-right text-xs text-[#667085]">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      <DisclaimerBanner />
    </div>
  );
}
