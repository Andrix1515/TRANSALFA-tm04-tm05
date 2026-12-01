export type RouteCode = 'TM-04' | 'TM-05';
export type TimeBandCode = 'Valle' | 'Punta';
export type VehicleType = 'County' | 'Rosa' | 'Coaster';
export type OptimizationModeId = 'lp_continuo' | 'milp_global' | 'milp_simplificado';

export interface Vehicle {
  id: VehicleType;
  name: VehicleType;
  manufacturerRef: string;
  units: number;
  capacitySeats: number;
  fuelEfficiencyKmPerGal: number;
  maintenanceCostPerKm: number;
  unitSharePercent: number;
  totalSeats: number;
}

export interface Route {
  id: RouteCode;
  code: RouteCode;
  name: string;
  description: string;
  totalMaxDemand: number;
}

export interface TimeBand {
  id: TimeBandCode;
  name: TimeBandCode;
  label: string;
  availableHours: number;
  description: string;
}

export interface RouteTimeBandCombination {
  id: string;
  routeKey: 'R1' | 'R2' | 'R3' | 'R4';
  routeId: RouteCode;
  timeBandId: TimeBandCode;
  label: string;
  availableHours: number;
  maxDemand: number;
  modeledDistanceKm: number;
  assumedAvgSpeedKmH: number;
  calculatedDurationHours: number;
  calculatedDurationMin: number;
  rotationFactor: number;
  minFrequencyRounds: number;
}

export interface ModelParameters {
  fleet: {
    countyUnits: number;
    rosaUnits: number;
    coasterUnits: number;
  };
  fuel: {
    pricePerGallon: number;
  };
  fares: {
    general: number;
    student: number;
    studentSharePercent: number;
  };
  resources: {
    valleyHours: number;
    peakHours: number;
    driverHours: number;
    availableBudget: number;
  };
  demand: {
    tm04Valley: number;
    tm04Peak: number;
    tm05Valley: number;
    tm05Peak: number;
  };
}

export interface OptimizationResult {
  id: OptimizationModeId;
  name: string;
  shortName: string;
  natureTag: string;
  natureVariant: 'info' | 'success' | 'warning';
  description: string;
  dailyContributionMargin: number;
  scheduledRounds: number | null;
  activeCombinations: number | null;
  isIntegerSolution: boolean;
  isAuditedReference: boolean;
  notes: string;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  isBase: boolean;
  parameters: ModelParameters;
  referenceResultId?: OptimizationModeId;
}

export interface DecisionVariableCell {
  code: string;
  vehicle: VehicleType;
  route: RouteCode;
  timeBand: TimeBandCode;
  routeKey: 'R1' | 'R2' | 'R3' | 'R4';
  combinationLabel: string;
  description: string;
  unit: string;
  passengersPerRound: number;
  variableCostPerRound: number;
  marginPerRound: number;
  marginPerHour: number;
}

export interface ConstraintGroup {
  id: string;
  name: string;
  count: number;
  category: string;
  description: string;
  expressionFormula: string;
  scope: string;
}

/* --- Stage 2: FastAPI Solver & Persistence Types --- */

export interface VariableAllocationItem {
  code: string;
  vehicle: VehicleType;
  route: RouteCode;
  timeBand: TimeBandCode;
  routeKey: string;
  combinationLabel: string;
  rounds: number;
  passengersPerRound: number;
  variableCostPerRound: number;
  marginPerRound: number;
  marginPerHour: number;
}

export interface ConstraintEvaluation {
  index: number;
  name: string;
  group: string;
  operator: '<=' | '>=';
  lhs: number;
  rhs: number;
  slack: number;
  utilizationPercent: number | null;
  satisfied: boolean;
}

export interface BreakdownItem {
  label: string;
  rounds: number;
  activeCombinations: number;
  estimatedMargin: number;
}

export interface DualDiagnostics {
  shadowPrices: ConstraintEvaluation[];
  reducedCosts: Array<{
    code: string;
    vehicle: string;
    combination: string;
    reducedCost: number;
  }>;
}

export interface SolvedModeResult {
  id: OptimizationModeId;
  name: string;
  shortName: string;
  natureTag: string;
  natureVariant: 'info' | 'success' | 'warning';
  description: string;
  feasible: boolean;
  statusMessage: string;
  dailyContributionMargin: number | null;
  scheduledRounds: number | null;
  activeCombinations: number | null;
  isIntegerSolution: boolean;
  isAuditedReference: boolean;
  notes: string;
  allocations: VariableAllocationItem[];
  vehicleBreakdown: BreakdownItem[];
  routeBreakdown: BreakdownItem[];
  timeBandBreakdown: BreakdownItem[];
  constraints: ConstraintEvaluation[];
  dualDiagnostics?: DualDiagnostics | null;
}

export interface SolveSuiteResponse {
  scenarioId: string;
  weightedFare: number;
  executionTimeMs: number;
  modes: SolvedModeResult[];
  coefficients: VariableAllocationItem[];
}

export interface SavedScenario {
  id: string;
  name: string;
  description: string;
  isBase: boolean;
  createdAtIso: string;
  parameters: ModelParameters;
  summary?: {
    lpMargin?: number | null;
    milpGlobalMargin?: number | null;
    milpGlobalRounds?: number | null;
    milpGlobalActive?: number | null;
    milpSimplifiedMargin?: number | null;
    milpSimplifiedRounds?: number | null;
  } | null;
}

export interface SavedScenarioCreate {
  name: string;
  description: string;
  parameters: ModelParameters;
}

export interface HealthResponse {
  status: string;
  engine: string;
  model: string;
}
