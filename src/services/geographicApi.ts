import type { RouteCode } from '../types';
import type {
  GeographicRoutesResponse,
  RouteDirectionCode,
  RouteGeometryCollection,
} from '../types/geographic';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const BASE = `${API_BASE_URL}/api/v1/routes`;

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // The response may not contain JSON.
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export function fetchGeographicRoutes(): Promise<GeographicRoutesResponse> {
  return requestJson(`${BASE}/geographic`);
}

export function saveStop(
  routeId: RouteCode,
  stopId: string,
  direction: RouteDirectionCode,
  patch: {
    name?: string;
    reference?: string;
    order?: number;
    lat?: number;
    lng?: number;
    selectedCandidateIndex?: number;
  },
): Promise<GeographicRoutesResponse> {
  return requestJson(`${BASE}/${routeId}/stops/${encodeURIComponent(stopId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ direction, ...patch }),
  });
}

export function createStop(
  routeId: RouteCode,
  direction: RouteDirectionCode,
  name: string,
  order: number,
): Promise<GeographicRoutesResponse> {
  return requestJson(`${BASE}/${routeId}/stops`, {
    method: 'POST',
    body: JSON.stringify({ direction, name, order }),
  });
}

export function removeStop(
  routeId: RouteCode,
  stopId: string,
  direction: RouteDirectionCode,
): Promise<GeographicRoutesResponse> {
  return requestJson(
    `${BASE}/${routeId}/stops/${encodeURIComponent(stopId)}?direction=${direction}`,
    { method: 'DELETE' },
  );
}

export function geocodeStop(
  routeId: RouteCode,
  stopId: string,
  direction: RouteDirectionCode,
): Promise<GeographicRoutesResponse> {
  return requestJson(
    `${BASE}/${routeId}/stops/${encodeURIComponent(stopId)}/geocode?direction=${direction}`,
    { method: 'POST' },
  );
}

export function rebuildRoute(
  routeId: RouteCode,
  direction: RouteDirectionCode,
  segmentId?: string,
): Promise<GeographicRoutesResponse> {
  return requestJson(`${BASE}/${routeId}/rebuild`, {
    method: 'POST',
    body: JSON.stringify({ direction, segmentId }),
  });
}

export function fetchRouteGeometry(
  routeId: RouteCode,
  direction?: RouteDirectionCode,
): Promise<RouteGeometryCollection> {
  const query = direction ? `?direction=${direction}` : '';
  return requestJson(`${BASE}/${routeId}/geometry${query}`);
}

export function validateStop(
  routeId: RouteCode,
  direction: RouteDirectionCode,
  stopId: string,
): Promise<GeographicRoutesResponse> {
  return requestJson(`${BASE}/${routeId}/validate`, {
    method: 'POST',
    body: JSON.stringify({ direction, stopIds: [stopId] }),
  });
}
