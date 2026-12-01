import { Sigma } from 'lucide-react';
import { DisclaimerBanner } from '../components/dashboard/DisclaimerBanner';
import { ConstraintsTable } from '../components/tables/ConstraintsTable';
import { DecisionVariablesTable } from '../components/tables/DecisionVariablesTable';
import { Badge } from '../components/ui/Badge';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import {
  BASE_MODEL_PARAMETERS,
  DECISION_VARIABLES_MATRIX,
  STUDY_METADATA,
  VEHICLES,
} from '../data/baseData';
import { formatCurrencyPEN, formatNumber } from '../utils/formatters';

export function MathematicalModel() {
  const { fuel, fares, resources, demand } = BASE_MODEL_PARAMETERS;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#1D2939] sm:text-2xl">
            Modelo matemático
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            Formulación definitiva LP / MILP (Trans Alfa · LINGO y SciPy/HiGHS)
          </p>
        </div>
        <Badge variant="navy">12 variables · 16 restricciones</Badge>
      </div>

      {/* 1. Objective function & auxiliary calculations */}
      <Card>
        <CardHeader
          title="1. Función objetivo y ecuaciones auxiliares"
          subtitle="Maximización del margen de contribución diario total en soles (S/)"
          action={<Badge variant="success">Maximización</Badge>}
        />
        <CardBody className="space-y-4">
          <div className="rounded-lg border border-[#E4E7EC] bg-[#172B46] p-4 text-white">
            <div className="flex items-center gap-2 text-xs font-medium text-[#A9BED6]">
              <Sigma className="h-4 w-4" aria-hidden="true" />
              <span>Función objetivo</span>
            </div>
            <p className="mt-2 font-mono text-sm sm:text-base">
              MAX Z = Σ_{'{i ∈ TIPO}'} Σ_{'{j ∈ RUTA}'} M(i, j) · X(i, j)
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-[#172B46]">Tarifa promedio ponderada</p>
              <p className="mt-1 font-mono text-xs text-[#475467]">
                TARIFA = TG · (1 − PEST) + TE · PEST = 2,00 · 0,70 + 1,00 · 0,30 ={' '}
                <strong className="text-[#168568]">S/ 1,70 / pasajero</strong>
              </p>
            </div>
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-[#172B46]">Duración y demanda por vuelta</p>
              <p className="mt-1 font-mono text-xs text-[#475467]">
                DUR(j) = DIST(j) / VEL(j) ··· Q(i, j) = PLAZAS(i) · ROT(j)
              </p>
            </div>
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-[#172B46]">Costo variable por vuelta</p>
              <p className="mt-1 font-mono text-xs text-[#475467]">
                C(i, j) = (DIESEL / KMGAL(i) + MANT(i)) · DIST(j) + TASA (TASA = S/ 3,00)
              </p>
            </div>
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
              <p className="text-xs font-semibold text-[#172B46]">Margen unitario por vuelta</p>
              <p className="mt-1 font-mono text-xs text-[#475467]">
                M(i, j) = TARIFA · Q(i, j) − C(i, j)
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* 2. Decision variables */}
      <section aria-label="Variables de decisión" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#1D2939]">2. Variables de decisión</h3>
          <span className="text-xs text-[#667085]">
            i ∈ {'{County, Rosa, Coaster}'} · j ∈ {'{R1: TM-04 Valle, R2: TM-04 Punta, R3: TM-05 Valle, R4: TM-05 Punta}'}
          </span>
        </div>
        <DecisionVariablesTable />
      </section>

      {/* Unit coefficients detail table */}
      <Card>
        <CardHeader
          title="Coeficientes unitarios calculados por combinación (base del estudio)"
          subtitle={`Tarifa promedio ponderada: ${formatCurrencyPEN(STUDY_METADATA.weightedFarePen)} · Tasa operativa: ${formatCurrencyPEN(STUDY_METADATA.tollFeePen)} / vuelta`}
        />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                  <th className="px-4 py-2.5 font-semibold tracking-wider text-[#667085] uppercase">
                    Variable
                  </th>
                  <th className="px-4 py-2.5 font-semibold tracking-wider text-[#667085] uppercase">
                    Vehículo
                  </th>
                  <th className="px-4 py-2.5 font-semibold tracking-wider text-[#667085] uppercase">
                    Combinación
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                    Pasajeros Q(i,j)
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                    Costo C(i,j)
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                    Margen M(i,j)
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold tracking-wider text-[#667085] uppercase">
                    Margen / hora
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {DECISION_VARIABLES_MATRIX.map((cell) => (
                  <tr key={cell.code} className="hover:bg-[#F8FAFC]/70">
                    <td className="px-4 py-2.5 font-mono font-semibold text-[#172B46]">
                      {cell.code}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-[#1D2939]">{cell.vehicle}</td>
                    <td className="px-4 py-2.5 text-[#475467]">
                      {cell.combinationLabel} ({cell.routeKey})
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatNumber(cell.passengersPerRound, 1)} pax
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatCurrencyPEN(cell.variableCostPerRound)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#168568] tabular-nums">
                      {formatCurrencyPEN(cell.marginPerRound)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#315C85] tabular-nums">
                      {formatCurrencyPEN(cell.marginPerHour)} / h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* 3. Model parameters */}
      <Card>
        <CardHeader
          title="3. Parámetros del estudio"
          subtitle="Valores base de entrada organizados por dimensión operativa y financiera"
        />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold tracking-wider text-[#315C85] uppercase">
                Flota disponible
              </p>
              <dl className="mt-3 space-y-2 text-xs">
                {VEHICLES.map((v) => (
                  <div key={v.id} className="flex items-center justify-between">
                    <dt className="text-[#475467]">
                      {v.name} ({v.capacitySeats} pl.)
                    </dt>
                    <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                      {v.units} unid.
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold tracking-wider text-[#315C85] uppercase">
                Tarifas y combustible
              </p>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Precio combustible</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatCurrencyPEN(fuel.pricePerGallon, 0)} / gal
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Tarifa general</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatCurrencyPEN(fares.general, 0)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Tarifa estudiante</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatCurrencyPEN(fares.student, 0)} ({fares.studentSharePercent} %)
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Tasa por vuelta</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatCurrencyPEN(STUDY_METADATA.tollFeePen)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold tracking-wider text-[#315C85] uppercase">
                Recursos disponibles
              </p>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Horas franja Valle</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {resources.valleyHours} h
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Horas franja Punta</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {resources.peakHours} h
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Horas de conductor</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(resources.driverHours)} h
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">Caja operativa</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatCurrencyPEN(resources.availableBudget, 0)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold tracking-wider text-[#315C85] uppercase">
                Demanda máxima
              </p>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">TM-04 Valle (R1)</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(demand.tm04Valley)} pax
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">TM-04 Punta (R2)</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(demand.tm04Peak)} pax
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">TM-05 Valle (R3)</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(demand.tm05Valley)} pax
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#475467]">TM-05 Punta (R4)</dt>
                  <dd className="font-mono font-semibold text-[#1D2939] tabular-nums">
                    {formatNumber(demand.tm05Peak)} pax
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* 4. Constraints */}
      <section aria-label="Restricciones del modelo" className="space-y-3">
        <h3 className="text-base font-semibold text-[#1D2939]">4. Restricciones (16 ecuaciones)</h3>
        <ConstraintsTable />
      </section>

      <DisclaimerBanner />
    </div>
  );
}
