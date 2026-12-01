import { Clock, Gauge, Repeat, Route as RouteIcon, Ruler, Users } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { RoutesScheduleTable } from '../components/tables/RoutesScheduleTable';
import { Badge } from '../components/ui/Badge';
import { Card, CardBody } from '../components/ui/Card';
import { ROUTE_TIME_BAND_COMBINATIONS, ROUTES } from '../data/baseData';
import { formatNumber } from '../utils/formatters';

const GeographicRoutesConsole = lazy(() =>
  import('../components/routes/GeographicRoutesConsole').then((module) => ({
    default: module.GeographicRoutesConsole,
  })),
);

export function RoutesPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Rutas y franjas
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Análisis operativo de las cuatro combinaciones de corredor y franja horaria
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ROUTES.map((route) => (
            <Badge key={route.id} variant="navy">
              {route.code}: {formatNumber(route.totalMaxDemand)} pax máx.
            </Badge>
          ))}
        </div>
      </div>

      {/* 4 combinations cards */}
      <section
        aria-label="Combinaciones de rutas y franjas"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
      >
        {ROUTE_TIME_BAND_COMBINATIONS.map((combo) => (
          <Card key={combo.id}>
            <CardBody className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B46]/8 text-[#172B46]">
                    <RouteIcon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1D2939]">{combo.label}</h3>
                    <p className="text-xs text-[#667085]">
                      {combo.routeId} · {combo.routeKey}
                    </p>
                  </div>
                </div>
                <Badge variant={combo.timeBandId === 'Punta' ? 'warning' : 'info'}>
                  {combo.timeBandId}
                </Badge>
              </div>

              <dl className="space-y-2.5 border-t border-[#E4E7EC] pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 text-[#667085]">
                    <Ruler className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
                    Distancia modelada
                  </dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {combo.modeledDistanceKm} km
                  </dd>
                </div>

                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 text-[#667085]">
                    <Gauge className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
                    Velocidad promedio
                  </dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {combo.assumedAvgSpeedKmH} km/h
                  </dd>
                </div>

                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 text-[#667085]">
                    <Clock className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
                    Duración calculada
                  </dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(combo.calculatedDurationHours, 2)} h (
                    {Math.round(combo.calculatedDurationMin)} min)
                  </dd>
                </div>

                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 text-[#667085]">
                    <Users className="h-3.5 w-3.5 text-[#315C85]" aria-hidden="true" />
                    Demanda máxima
                  </dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(combo.maxDemand)} pax
                  </dd>
                </div>

                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 text-[#667085]">
                    <Repeat className="h-3.5 w-3.5 text-[#168568]" aria-hidden="true" />
                    Frecuencia mínima
                  </dt>
                  <dd className="font-mono font-semibold text-[#168568] tabular-nums">
                    {combo.minFrequencyRounds} vueltas
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>
        ))}
      </section>

      {/* Operational table */}
      <RoutesScheduleTable />

      <Suspense
        fallback={
          <div className="rounded-xl bg-[#0B1320] p-8 text-center text-sm text-slate-300">
            Cargando el centro de operaciones geográficas…
          </div>
        }
      >
        <GeographicRoutesConsole />
      </Suspense>

      <DisclaimerBanner />
    </div>
  );
}
