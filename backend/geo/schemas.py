from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

RouteCode = Literal["TM-04", "TM-05"]
DirectionCode = Literal["ida", "vuelta"]
StopValidationStatus = Literal[
    "pendiente",
    "geocodificado_automaticamente",
    "revisado",
    "validado",
]
ConfidenceLevel = Literal["alta", "media", "baja", "ninguna"]
SegmentStatus = Literal[
    "ok",
    "pendiente",
    "discrepancia_itinerario",
    "salto_excesivo",
    "desconectado",
]


class GeocodingCandidate(BaseModel):
    lat: float
    lng: float
    displayName: str
    source: str
    category: Optional[str] = None
    district: Optional[str] = None
    score: float = 0.0


class GeoStop(BaseModel):
    id: str
    routeId: RouteCode
    direction: DirectionCode
    order: int
    name: str
    reference: str = ""
    expectedDistrict: str = ""
    itineraryHint: str = ""
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: str = ""
    source: str = ""
    confidence: ConfidenceLevel = "ninguna"
    status: StopValidationStatus = "pendiente"
    candidates: list[GeocodingCandidate] = Field(default_factory=list)
    notes: str = ""
    updatedAt: Optional[str] = None


class GeoSegment(BaseModel):
    id: str
    routeId: RouteCode
    direction: DirectionCode
    fromStopId: str
    toStopId: str
    fromOrder: int
    toOrder: int
    status: SegmentStatus = "pendiente"
    distanceKm: Optional[float] = None
    durationMin: Optional[float] = None
    geometry: Optional[dict[str, Any]] = None
    source: str = ""
    calculatedAt: Optional[str] = None
    osrmStreets: list[str] = Field(default_factory=list)
    itineraryMatched: Optional[bool] = None
    observations: str = ""


class GeoDiagnosticIssue(BaseModel):
    id: str
    severity: Literal["error", "warning", "info"]
    code: str
    direction: DirectionCode
    stopId: Optional[str] = None
    segmentId: Optional[str] = None
    message: str


class DirectionMetrics(BaseModel):
    totalStops: int
    pendingStops: int
    autoGeocodedStops: int
    reviewedStops: int
    validatedStops: int
    totalSegments: int
    reconstructedSegments: int
    pendingSegments: int
    issueSegments: int
    reconstructedDistanceKm: float


class RouteDirectionData(BaseModel):
    direction: DirectionCode
    label: str
    itineraryText: str
    itineraryStreets: list[str]
    historicalReferenceKm: Optional[float] = None
    stops: list[GeoStop]
    segments: list[GeoSegment]
    diagnostics: list[GeoDiagnosticIssue] = Field(default_factory=list)
    metrics: DirectionMetrics


class SourceReference(BaseModel):
    id: str
    title: str
    url: str
    referenceDate: str
    status: str
    notes: str


class GeographicRouteData(BaseModel):
    id: RouteCode
    code: RouteCode
    previousCode: str
    nickname: str
    name: str
    origin: str
    destination: str
    city: str
    operator: str
    color: str
    vueltaColor: str
    modeledRoundTripKm: float
    historicalScheduleNote: str
    validationState: Literal["pendiente", "en_revision", "validado"] = "en_revision"
    ida: RouteDirectionData
    vuelta: RouteDirectionData


class GeographicRoutesResponse(BaseModel):
    generatedAt: str
    referenceDisclaimer: str
    sources: list[SourceReference]
    routes: list[GeographicRouteData]


class StopUpdatePayload(BaseModel):
    direction: DirectionCode
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    reference: Optional[str] = Field(default=None, max_length=240)
    lat: Optional[float] = Field(default=None, ge=-18.5, le=-0.0)
    lng: Optional[float] = Field(default=None, ge=-82.0, le=-68.0)
    order: Optional[int] = Field(default=None, ge=1)
    notes: Optional[str] = Field(default=None, max_length=400)
    selectedCandidateIndex: Optional[int] = Field(default=None, ge=0)
    rebuildTouchingSegments: bool = True


class StopCreatePayload(BaseModel):
    direction: DirectionCode
    name: str = Field(min_length=1, max_length=160)
    reference: str = Field(default="", max_length=240)
    order: Optional[int] = Field(default=None, ge=1)
    lat: Optional[float] = Field(default=None, ge=-18.5, le=-0.0)
    lng: Optional[float] = Field(default=None, ge=-82.0, le=-68.0)


class RebuildRoutePayload(BaseModel):
    direction: Optional[DirectionCode] = None
    segmentId: Optional[str] = None
    stopId: Optional[str] = None
    preserveValidated: bool = True
    geocodeMissing: bool = False


class ValidateRoutePayload(BaseModel):
    direction: Optional[DirectionCode] = None
    stopIds: Optional[list[str]] = None
    markReviewedAsValidated: bool = False
    notes: Optional[str] = None
