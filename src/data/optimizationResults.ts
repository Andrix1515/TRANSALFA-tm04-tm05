import type { OptimizationResult, SolvedModeResult } from '../types';
import { DECISION_VARIABLES_MATRIX } from './baseData';

export const OPTIMIZATION_RESULTS: OptimizationResult[] = [
  {
    id: 'lp_continuo',
    name: 'Programación lineal continua',
    shortName: 'LP continuo',
    natureTag: 'Cota teórica continua',
    natureVariant: 'info',
    description:
      'Relajación continua del modelo matemático que permite cantidades fraccionarias de vueltas. Sirve como referencia máxima teórica del margen de contribución.',
    dailyContributionMargin: 38999.16,
    scheduledRounds: null,
    activeCombinations: null,
    isIntegerSolution: false,
    isAuditedReference: true,
    notes: 'No aplicable como programación discreta directa sin redondeo o restricción entera.',
  },
  {
    id: 'milp_global',
    name: 'Programación lineal entera global',
    shortName: 'MILP entero global',
    natureTag: 'Óptimo entero',
    natureVariant: 'success',
    description:
      'Solución óptima global con variables enteras de vueltas programadas. Maximiza el margen diario respetando todas las restricciones del modelo.',
    dailyContributionMargin: 38956.28,
    scheduledRounds: 303,
    activeCombinations: 8,
    isIntegerSolution: true,
    isAuditedReference: true,
    notes: 'Solución de referencia principal para el escenario base del estudio.',
  },
  {
    id: 'milp_simplificado',
    name: 'Plan entero operativo simplificado',
    shortName: 'MILP operativo simplificado',
    natureTag: 'Plan operativo compacto',
    natureVariant: 'warning',
    description:
      'Alternativa entera orientada a simplificar la gestión en despacho al reducir el número de combinaciones vehículo-ruta-franja activas.',
    dailyContributionMargin: 38878.07,
    scheduledRounds: 302,
    activeCombinations: 6,
    isIntegerSolution: true,
    isAuditedReference: true,
    notes: 'Sacrifica S/ 78,21 diarios frente al óptimo entero global a cambio de menor complejidad operativa.',
  },
];

export const AUDITED_KPIS = {
  optimalIntegerMargin: 38956.28,
  scheduledRoundsOptimal: 303,
  activeCombinationsOptimal: 8,
  differenceVsSimplified: Number((38956.28 - 38878.07).toFixed(2)), // 78.21
  lpGapVsOptimalInteger: Number((38999.16 - 38956.28).toFixed(2)), // 42.88
  lpGapPercentVsOptimalInteger: ((38999.16 - 38956.28) / 38999.16) * 100,
  simplifiedGapPercentVsOptimalInteger: ((38956.28 - 38878.07) / 38956.28) * 100,
  simplifiedGapPercentVsLp: ((38999.16 - 38878.07) / 38999.16) * 100,
} as const;

/**
 * Vectores solución auditados del modelo base (HiGHS con mip_rel_gap = 0.0 / LINGO),
 * usados como respaldo estático cuando el backend FastAPI aún no ha sido consultado.
 */
const AUDITED_ROUNDS_MAP: Record<string, Record<string, number>> = {
  lp_continuo: {
    'X(1,1)': 42.4751,
    'X(1,2)': 13.0084,
    'X(1,3)': 86.0215,
    'X(1,4)': 84.6774,
    'X(2,2)': 42.6087,
    'X(3,2)': 33.4783,
  },
  milp_global: {
    'X(1,1)': 44,
    'X(1,2)': 24,
    'X(1,3)': 86,
    'X(1,4)': 65,
    'X(2,2)': 38,
    'X(2,4)': 6,
    'X(3,2)': 25,
    'X(3,4)': 15,
  },
  milp_simplificado: {
    'X(1,1)': 44,
    'X(1,2)': 13,
    'X(1,3)': 86,
    'X(1,4)': 84,
    'X(2,2)': 42,
    'X(3,2)': 33,
  },
};

export function buildStaticSolvedModes(): SolvedModeResult[] {
  return OPTIMIZATION_RESULTS.map((baseMode) => {
    const vector = AUDITED_ROUNDS_MAP[baseMode.id] ?? {};
    const allocations = DECISION_VARIABLES_MATRIX.map((cell) => ({
      code: cell.code,
      vehicle: cell.vehicle,
      route: cell.route,
      timeBand: cell.timeBand,
      routeKey: cell.routeKey,
      combinationLabel: cell.combinationLabel,
      rounds: vector[cell.code] ?? 0,
      passengersPerRound: cell.passengersPerRound,
      variableCostPerRound: cell.variableCostPerRound,
      marginPerRound: cell.marginPerRound,
      marginPerHour: cell.marginPerHour,
    }));

    const aggregate = (keys: string[], selector: (a: (typeof allocations)[number]) => string) =>
      keys.map((label) => {
        const matched = allocations.filter((a) => selector(a) === label);
        return {
          label,
          rounds: Number(matched.reduce((acc, item) => acc + item.rounds, 0).toFixed(4)),
          activeCombinations: matched.filter((item) => item.rounds > 1e-6).length,
          estimatedMargin: Number(
            matched.reduce((acc, item) => acc + item.rounds * item.marginPerRound, 0).toFixed(2),
          ),
        };
      });

    return {
      ...baseMode,
      feasible: true,
      statusMessage: 'Referencia auditada del estudio (LINGO / HiGHS)',
      allocations,
      vehicleBreakdown: aggregate(['County', 'Rosa', 'Coaster'], (a) => a.vehicle),
      routeBreakdown: aggregate(['TM-04', 'TM-05'], (a) => a.route),
      timeBandBreakdown: aggregate(['Valle', 'Punta'], (a) => a.timeBand),
      constraints: [],
      dualDiagnostics: null,
    };
  });
}

export const STATIC_AUDITED_MODES: SolvedModeResult[] = buildStaticSolvedModes();
