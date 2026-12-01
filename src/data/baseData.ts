import type {
  ConstraintGroup,
  DecisionVariableCell,
  ModelParameters,
  Route,
  RouteTimeBandCombination,
  Scenario,
  TimeBand,
  Vehicle,
} from '../types';

export const STUDY_METADATA = {
  projectName: 'TRANS ALFA OPTIMIZER',
  caseStudyCompany: 'Empresa de Transportes y Servicios Múltiples Alfa S.A. (Trans Alfa)',
  studyType: 'Investigación académica aplicada — Investigación Operativa (Huancayo, Junín - Perú)',
  scenarioLabel: 'Base del estudio',
  lastUpdateLabel: 'Referencia auditada LINGO / HiGHS',
  disclaimerText:
    'Los resultados representan soluciones matemáticas calculadas a partir de los parámetros y supuestos establecidos en el estudio. No constituyen registros financieros oficiales de la empresa.',
  modelStructure: {
    decisionVariablesCount: 12,
    constraintsCount: 16,
    vehicleTypesCount: 3,
    routesCount: 2,
    timeBandsCount: 2,
    solutionModesCount: 3,
  },
  tollFeePen: 3.0,
  weightedFarePen: 1.7,
} as const;

export const VEHICLES: Vehicle[] = [
  {
    id: 'County',
    name: 'County',
    manufacturerRef: 'Unidad vehicular tipo County',
    units: 40,
    capacitySeats: 31,
    fuelEfficiencyKmPerGal: 17,
    maintenanceCostPerKm: 0.35,
    unitSharePercent: (40 / 90) * 100,
    totalSeats: 40 * 31,
  },
  {
    id: 'Rosa',
    name: 'Rosa',
    manufacturerRef: 'Unidad vehicular tipo Rosa',
    units: 28,
    capacitySeats: 29,
    fuelEfficiencyKmPerGal: 14,
    maintenanceCostPerKm: 0.4,
    unitSharePercent: (28 / 90) * 100,
    totalSeats: 28 * 29,
  },
  {
    id: 'Coaster',
    name: 'Coaster',
    manufacturerRef: 'Unidad vehicular tipo Coaster',
    units: 22,
    capacitySeats: 29,
    fuelEfficiencyKmPerGal: 15,
    maintenanceCostPerKm: 0.38,
    unitSharePercent: (22 / 90) * 100,
    totalSeats: 22 * 29,
  },
];

export const TOTAL_FLEET_UNITS = VEHICLES.reduce((acc, v) => acc + v.units, 0);
export const TOTAL_FLEET_SEATS = VEHICLES.reduce((acc, v) => acc + v.totalSeats, 0);

export const ROUTES: Route[] = [
  {
    id: 'TM-04',
    code: 'TM-04',
    name: 'Ruta TM-04',
    description: 'Corredor urbano analizado (46 km ida y vuelta por vuelta modelada).',
    totalMaxDemand: 7000 + 12500,
  },
  {
    id: 'TM-05',
    code: 'TM-05',
    name: 'Ruta TM-05',
    description: 'Corredor urbano analizado (26 km ida y vuelta por vuelta modelada).',
    totalMaxDemand: 8000 + 10500,
  },
];

export const TIME_BANDS: TimeBand[] = [
  {
    id: 'Valle',
    name: 'Valle',
    label: 'Franja Valle',
    availableHours: 9,
    description: 'Periodo operativo de demanda regular (17 km/h velocidad promedio, 9 h disponibles).',
  },
  {
    id: 'Punta',
    name: 'Punta',
    label: 'Franja Punta',
    availableHours: 5,
    description: 'Periodo de alta demanda horaria (14 km/h velocidad promedio, 5 h disponibles).',
  },
];

export const BASE_MODEL_PARAMETERS: ModelParameters = {
  fleet: {
    countyUnits: 40,
    rosaUnits: 28,
    coasterUnits: 22,
  },
  fuel: {
    pricePerGallon: 20,
  },
  fares: {
    general: 2,
    student: 1,
    studentSharePercent: 30,
  },
  resources: {
    valleyHours: 9,
    peakHours: 5,
    driverHours: 800,
    availableBudget: 17800,
  },
  demand: {
    tm04Valley: 7000,
    tm04Peak: 12500,
    tm05Valley: 8000,
    tm05Peak: 10500,
  },
};

export const BASE_SCENARIO: Scenario = {
  id: 'base-estudio',
  name: 'Escenario Base del Estudio',
  description:
    'Configuración de referencia auditada con parámetros públicos, observaciones de campo y estimaciones académicas.',
  isBase: true,
  parameters: BASE_MODEL_PARAMETERS,
  referenceResultId: 'milp_global',
};

export const ROUTE_TIME_BAND_COMBINATIONS: RouteTimeBandCombination[] = [
  {
    id: 'TM-04-Valle',
    routeKey: 'R1',
    routeId: 'TM-04',
    timeBandId: 'Valle',
    label: 'TM-04 Valle',
    availableHours: BASE_MODEL_PARAMETERS.resources.valleyHours,
    maxDemand: BASE_MODEL_PARAMETERS.demand.tm04Valley,
    modeledDistanceKm: 46,
    assumedAvgSpeedKmH: 17,
    calculatedDurationHours: 46 / 17,
    calculatedDurationMin: (46 / 17) * 60,
    rotationFactor: 3.0,
    minFrequencyRounds: 19,
  },
  {
    id: 'TM-04-Punta',
    routeKey: 'R2',
    routeId: 'TM-04',
    timeBandId: 'Punta',
    label: 'TM-04 Punta',
    availableHours: BASE_MODEL_PARAMETERS.resources.peakHours,
    maxDemand: BASE_MODEL_PARAMETERS.demand.tm04Peak,
    modeledDistanceKm: 46,
    assumedAvgSpeedKmH: 14,
    calculatedDurationHours: 46 / 14,
    calculatedDurationMin: (46 / 14) * 60,
    rotationFactor: 4.2,
    minFrequencyRounds: 50,
  },
  {
    id: 'TM-05-Valle',
    routeKey: 'R3',
    routeId: 'TM-05',
    timeBandId: 'Valle',
    label: 'TM-05 Valle',
    availableHours: BASE_MODEL_PARAMETERS.resources.valleyHours,
    maxDemand: BASE_MODEL_PARAMETERS.demand.tm05Valley,
    modeledDistanceKm: 26,
    assumedAvgSpeedKmH: 17,
    calculatedDurationHours: 26 / 17,
    calculatedDurationMin: (26 / 17) * 60,
    rotationFactor: 3.0,
    minFrequencyRounds: 19,
  },
  {
    id: 'TM-05-Punta',
    routeKey: 'R4',
    routeId: 'TM-05',
    timeBandId: 'Punta',
    label: 'TM-05 Punta',
    availableHours: BASE_MODEL_PARAMETERS.resources.peakHours,
    maxDemand: BASE_MODEL_PARAMETERS.demand.tm05Peak,
    modeledDistanceKm: 26,
    assumedAvgSpeedKmH: 14,
    calculatedDurationHours: 26 / 14,
    calculatedDurationMin: (26 / 14) * 60,
    rotationFactor: 4.0,
    minFrequencyRounds: 50,
  },
];

export const DECISION_VARIABLES_MATRIX: DecisionVariableCell[] = VEHICLES.flatMap(
  (vehicle, rowIdx) =>
    ROUTE_TIME_BAND_COMBINATIONS.map((col, colIdx) => {
      const passengersPerRound = vehicle.capacitySeats * col.rotationFactor;
      const variableCostPerRound =
        (BASE_MODEL_PARAMETERS.fuel.pricePerGallon / vehicle.fuelEfficiencyKmPerGal +
          vehicle.maintenanceCostPerKm) *
          col.modeledDistanceKm +
        STUDY_METADATA.tollFeePen;
      const marginPerRound = STUDY_METADATA.weightedFarePen * passengersPerRound - variableCostPerRound;
      const marginPerHour = marginPerRound / col.calculatedDurationHours;

      return {
        code: `X(${rowIdx + 1},${colIdx + 1})`,
        vehicle: vehicle.id,
        route: col.routeId,
        timeBand: col.timeBandId,
        routeKey: col.routeKey,
        combinationLabel: col.label,
        description: `Vueltas diarias de flota ${vehicle.name} en ${col.label} (${col.routeKey}).`,
        unit: 'vueltas/día (continua en LP; entera en MILP)',
        passengersPerRound: Number(passengersPerRound.toFixed(1)),
        variableCostPerRound: Number(variableCostPerRound.toFixed(2)),
        marginPerRound: Number(marginPerRound.toFixed(2)),
        marginPerHour: Number(marginPerHour.toFixed(2)),
      };
    }),
);

export const CONSTRAINT_GROUPS: ConstraintGroup[] = [
  {
    id: 'vehicle-hours',
    name: 'Disponibilidad horaria de vehículos',
    count: 6,
    category: 'Capacidad de flota',
    description:
      'Limita las horas-vehículo consumidas por cada tipología (County, Rosa, Coaster) en cada franja (Valle: 9 h, Punta: 5 h) según unidades disponibles.',
    expressionFormula:
      'Σ_{j ∈ Banda(b)} DUR(j) · X(i, j) ≤ HDIS(b) · UNID(i)   ∀ i ∈ TIPO, b ∈ {Valle, Punta}',
    scope: 'Por tipo de vehículo y franja horaria',
  },
  {
    id: 'driver-hours',
    name: 'Horas de conductor',
    count: 1,
    category: 'Recurso humano',
    description:
      'Restringe la suma total de horas de conducción requeridas en todas las rutas, franjas y tipos de vehículos al límite diario de 800 horas.',
    expressionFormula: 'Σ_{i, j} DUR(j) · X(i, j) ≤ HCOND   (HCOND = 800 h/día)',
    scope: 'Global diario',
  },
  {
    id: 'variable-cost-budget',
    name: 'Presupuesto de costos variables',
    count: 1,
    category: 'Restricción financiera',
    description:
      'Asegura que los costos variables operativos totales (combustible, mantenimiento y tasa S/ 3,00/vuelta) no excedan la caja diaria disponible de S/ 17 800.',
    expressionFormula: 'Σ_{i, j} C(i, j) · X(i, j) ≤ CAJA   (CAJA = S/ 17 800)',
    scope: 'Global diario',
  },
  {
    id: 'max-demand',
    name: 'Demanda máxima',
    count: 4,
    category: 'Mercado y capacidad',
    description:
      'Acota los pasajeros transportados Q(i,j) = PLAZAS(i)·ROT(j) en cada combinación ruta-franja al límite de demanda máxima (7 000, 12 500, 8 000 y 10 500).',
    expressionFormula: 'Σ_{i} Q(i, j) · X(i, j) ≤ DEM(j)   ∀ j ∈ {R1, R2, R3, R4}',
    scope: 'Por combinación ruta-franja',
  },
  {
    id: 'min-frequency',
    name: 'Frecuencia mínima',
    count: 4,
    category: 'Nivel de servicio',
    description:
      'Garantiza un mínimo de vueltas operativas por combinación ruta-franja (19 en Valle y 50 en Punta) para mantener cobertura y continuidad del servicio.',
    expressionFormula: 'Σ_{i} X(i, j) ≥ FMIN(j)   (FMIN = [19, 50, 19, 50])',
    scope: 'Por combinación ruta-franja',
  },
];

export const STUDY_INFO_SECTIONS = {
  projectName: 'TRANS ALFA OPTIMIZER',
  generalObjective:
    'Analizar, modelar y optimizar la programación operativa diaria de la flota de transporte urbano de la empresa Trans Alfa, maximizando el margen de contribución sujeto a restricciones técnicas, operativas, presupuestarias y de demanda.',
  scope:
    'El estudio comprende la operación diaria sobre dos rutas urbanas (TM-04 y TM-05), segmentadas en dos franjas horarias (Valle y Punta), asignando tres tipologías vehiculares (County, Rosa y Coaster) mediante modelos de Programación Lineal (LP) y Programación Lineal Entera Mixta (MILP).',
  studiedRoutes: ['TM-04 (Franjas Valle y Punta · 46 km)', 'TM-05 (Franjas Valle y Punta · 26 km)'],
  methodology: [
    'Programación Lineal Continua (LP - HiGHS): cota teórica superior (S/ 38 999,16) que admite valores fraccionarios y entrega precios sombra y costos reducidos.',
    'Programación Lineal Entera Mixta Global (MILP - HiGHS con gap 0 %): impone integralidad sobre las 12 variables de decisión logrando el óptimo entero exacto (S/ 38 956,28, 303 vueltas, 8 combinaciones activas).',
    'Plan Entero Operativo Simplificado (MILP): restringe la operación a las 6 combinaciones activas de la solución LP para simplificar la gestión en campo (S/ 38 878,07, 302 vueltas).',
  ],
  dataSourcesDistinction: [
    {
      label: 'Datos públicos',
      detail:
        'Parámetros regulatorios, tarifas referenciales de transporte urbano (general S/ 2,00 y estudiante S/ 1,00) y características técnicas nominales de referencia de las unidades.',
    },
    {
      label: 'Observaciones de campo',
      detail:
        'Comportamiento operativo en las rutas TM-04 y TM-05, diferenciación entre periodos Valle (9 h, 17 km/h) y Punta (5 h, 14 km/h), rotación de pasajeros y composición de flota (40 County, 28 Rosa, 22 Coaster).',
    },
    {
      label: 'Estimaciones del estudio',
      detail:
        'Supuestos de demanda máxima por ruta y franja, porcentaje de tarifa estudiantil (30 %), disponibilidad total de horas-conductor (800 h), caja operativa disponible (S/ 17 800), tasa operativa (S/ 3,00/vuelta), rendimientos y costos de mantenimiento por km.',
    },
  ],
  limitations: [
    'Investigación académica aplicada: los resultados son estimaciones matemáticas condicionadas a los parámetros asumidos y no representan estados contables o financieros oficiales de Trans Alfa.',
    'Modelo agregado determinístico: en su formulación base no incorpora variabilidad estocástica de tráfico en tiempo real ni incidentes imprevistos en ruta.',
    'Información geográfica no incluida en esta etapa: no se dispone de coordenadas georreferenciadas ni paraderos verificados para trazado cartográfico.',
    'Ejecución interactiva conectada a FastAPI (Etapa 2): cuando el servidor FastAPI local está activo, todas las simulaciones y optimizaciones se resuelven en vivo con SciPy/HiGHS.',
  ],
};
