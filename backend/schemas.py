from typing import Literal, Optional
from pydantic import BaseModel, Field

RouteCode = Literal["TM-04", "TM-05"]
TimeBandCode = Literal["Valle", "Punta"]
VehicleType = Literal["County", "Rosa", "Coaster"]
OptimizationModeId = Literal["lp_continuo", "milp_global", "milp_simplificado"]


class FleetParameters(BaseModel):
    countyUnits: int = Field(default=40, ge=0, le=500)
    rosaUnits: int = Field(default=28, ge=0, le=500)
    coasterUnits: int = Field(default=22, ge=0, le=500)


class FuelParameters(BaseModel):
    pricePerGallon: float = Field(default=20.0, gt=0, le=200)


class FareParameters(BaseModel):
    general: float = Field(default=2.0, ge=0, le=50)
    student: float = Field(default=1.0, ge=0, le=50)
    studentSharePercent: float = Field(default=30.0, ge=0, le=100)


class ResourceParameters(BaseModel):
    valleyHours: float = Field(default=9.0, gt=0, le=24)
    peakHours: float = Field(default=5.0, gt=0, le=24)
    driverHours: float = Field(default=800.0, gt=0, le=10000)
    availableBudget: float = Field(default=17800.0, gt=0, le=1000000)


class DemandParameters(BaseModel):
    tm04Valley: float = Field(default=7000.0, ge=0, le=200000)
    tm04Peak: float = Field(default=12500.0, ge=0, le=200000)
    tm05Valley: float = Field(default=8000.0, ge=0, le=200000)
    tm05Peak: float = Field(default=10500.0, ge=0, le=200000)


class ModelParametersSchema(BaseModel):
    fleet: FleetParameters = Field(default_factory=FleetParameters)
    fuel: FuelParameters = Field(default_factory=FuelParameters)
    fares: FareParameters = Field(default_factory=FareParameters)
    resources: ResourceParameters = Field(default_factory=ResourceParameters)
    demand: DemandParameters = Field(default_factory=DemandParameters)


class VariableAllocationItem(BaseModel):
    code: str
    vehicle: VehicleType
    route: RouteCode
    timeBand: TimeBandCode
    routeKey: str
    combinationLabel: str
    rounds: float
    passengersPerRound: float
    variableCostPerRound: float
    marginPerRound: float
    marginPerHour: float


class ConstraintEvaluation(BaseModel):
    index: int
    name: str
    group: str
    operator: Literal["<=", ">="]
    lhs: float
    rhs: float
    slack: float
    utilizationPercent: Optional[float] = None
    satisfied: bool


class BreakdownItem(BaseModel):
    label: str
    rounds: float
    activeCombinations: int
    estimatedMargin: float


class DualDiagnostics(BaseModel):
    shadowPrices: list[ConstraintEvaluation]
    reducedCosts: list[dict[str, float | str]]


class SolvedModeResult(BaseModel):
    id: OptimizationModeId
    name: str
    shortName: str
    natureTag: str
    natureVariant: Literal["info", "success", "warning"]
    description: str
    feasible: bool
    statusMessage: str
    dailyContributionMargin: Optional[float] = None
    scheduledRounds: Optional[float] = None
    activeCombinations: Optional[int] = None
    isIntegerSolution: bool
    isAuditedReference: bool
    notes: str
    allocations: list[VariableAllocationItem] = Field(default_factory=list)
    vehicleBreakdown: list[BreakdownItem] = Field(default_factory=list)
    routeBreakdown: list[BreakdownItem] = Field(default_factory=list)
    timeBandBreakdown: list[BreakdownItem] = Field(default_factory=list)
    constraints: list[ConstraintEvaluation] = Field(default_factory=list)
    dualDiagnostics: Optional[DualDiagnostics] = None


class SolveOptimizationRequest(BaseModel):
    scenarioId: str = "custom"
    mode: OptimizationModeId = "milp_global"
    parameters: ModelParametersSchema = Field(default_factory=ModelParametersSchema)


class SolveSuiteRequest(BaseModel):
    scenarioId: str = "custom"
    parameters: ModelParametersSchema = Field(default_factory=ModelParametersSchema)


class SolveSuiteResponse(BaseModel):
    scenarioId: str
    weightedFare: float
    executionTimeMs: float
    modes: list[SolvedModeResult]
    coefficients: list[VariableAllocationItem]


class SavedScenarioCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=400)
    parameters: ModelParametersSchema


class SavedScenario(BaseModel):
    id: str
    name: str
    description: str
    isBase: bool = False
    createdAtIso: str
    parameters: ModelParametersSchema
    summary: Optional[dict[str, Optional[float | int]]] = None
