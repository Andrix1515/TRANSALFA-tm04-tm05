import { Bus, Clock, Layers, Route as RouteIcon, ShieldCheck, Variable } from 'lucide-react';
import { STUDY_METADATA } from '../../data/baseData';
import { Card, CardBody, CardHeader } from '../ui/Card';

export function ModelSummaryCard() {
  const { modelStructure } = STUDY_METADATA;

  const summaryItems = [
    {
      label: 'Variables de decisión',
      value: modelStructure.decisionVariablesCount,
      detail: 'Matriz 3 vehículos × 4 combinaciones',
      icon: Variable,
    },
    {
      label: 'Restricciones',
      value: modelStructure.constraintsCount,
      detail: '6 flota · 1 conductor · 1 caja · 4 dem. · 4 frec.',
      icon: ShieldCheck,
    },
    {
      label: 'Tipos de vehículos',
      value: modelStructure.vehicleTypesCount,
      detail: 'County (40), Rosa (28), Coaster (22)',
      icon: Bus,
    },
    {
      label: 'Rutas analizadas',
      value: modelStructure.routesCount,
      detail: 'Corredores urbanos TM-04 y TM-05',
      icon: RouteIcon,
    },
    {
      label: 'Franjas horarias',
      value: modelStructure.timeBandsCount,
      detail: 'Valle (9 h) y Punta (5 h)',
      icon: Clock,
    },
    {
      label: 'Modos de solución',
      value: modelStructure.solutionModesCount,
      detail: 'LP continuo, MILP global y simplificado',
      icon: Layers,
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Resumen estructural del modelo matemático"
        subtitle="Dimensionamiento del problema LP / MILP para la operación diaria de Trans Alfa"
      />
      <CardBody>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {summaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#667085]">{item.label}</span>
                  <Icon className="h-4 w-4 text-[#315C85]" aria-hidden="true" />
                </div>
                <p className="mt-2 text-xl font-bold text-[#172B46] tabular-nums">{item.value}</p>
                <p className="mt-1 text-[11px] leading-snug text-[#667085]">{item.detail}</p>
              </div>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
}
