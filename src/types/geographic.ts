import type { RouteCode } from './index';

export type RouteDirectionCode = 'ida' | 'vuelta';
export type StopStatus =
  | 'pendiente'
  | 'geocodificado_automaticamente'
  | 'revisado'
  | 'validado';

export interface GeocodingCandidate {
  lat: number;
  lng: number;
  displayName: string;
  source: string;
  category?: string | null;
  district?: string | null;
  score: number;
}

export interface GeographicStop {
  id: string;
  routeId: RouteCode;
  direction: RouteDirectionCode;
  order: number;
  name: string;
  reference: string;
  expectedDistrict: string;
  itineraryHint: string;
  lat: number | null;
  lng: number | null;
  address: string;
  source: string;
  confidence: 'alta' | 'media' | 'baja' | 'ninguna';
  status: StopStatus;
  candidates: GeocodingCandidate[];
  notes: string;
  updatedAt: string | null;
}

export interface GeographicSegment {
  id: string;
  routeId: RouteCode;
  direction: RouteDirectionCode;
  fromStopId: string;
  toStopId: string;
  fromOrder: number;
  toOrder: number;
  status: 'ok' | 'pendiente' | 'discrepancia_itinerario' | 'salto_excesivo' | 'desconectado';
  distanceKm: number | null;
  durationMin: number | null;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  } | null;
  source: string;
  calculatedAt: string | null;
  osrmStreets: string[];
  itineraryMatched: boolean | null;
  observations: string;
}

export interface GeographicDirection {
  direction: RouteDirectionCode;
  label: string;
  itineraryText: string;
  itineraryStreets: string[];
  historicalReferenceKm: number | null;
  stops: GeographicStop[];
  segments: GeographicSegment[];
  diagnostics: Array<{
    id: string;
    severity: 'error' | 'warning' | 'info';
    code: string;
    direction: RouteDirectionCode;
    stopId: string | null;
    segmentId: string | null;
    message: string;
  }>;
  metrics: {
    totalStops: number;
    pendingStops: number;
    autoGeocodedStops: number;
    reviewedStops: number;
    validatedStops: number;
    totalSegments: number;
    reconstructedSegments: number;
    pendingSegments: number;
    issueSegments: number;
    reconstructedDistanceKm: number;
  };
}

export interface GeographicRoute {
  id: RouteCode;
  code: RouteCode;
  previousCode: string;
  nickname: string;
  name: string;
  origin: string;
  destination: string;
  city: string;
  operator: string;
  color: string;
  vueltaColor: string;
  modeledRoundTripKm: number;
  historicalScheduleNote: string;
  validationState: 'pendiente' | 'en_revision' | 'validado';
  ida: GeographicDirection;
  vuelta: GeographicDirection;
}

export interface GeographicRoutesResponse {
  generatedAt: string;
  referenceDisclaimer: string;
  sources: Array<{
    id: string;
    title: string;
    url: string;
    referenceDate: string;
    status: string;
    notes: string;
  }>;
  routes: GeographicRoute[];
}

export interface RouteGeometryCollection {
  type: 'FeatureCollection';
  routeId: RouteCode;
  pendingSegments: number;
  features: Array<{
    type: 'Feature';
    geometry: NonNullable<GeographicSegment['geometry']>;
    properties: Omit<GeographicSegment, 'geometry'>;
  }>;
}
