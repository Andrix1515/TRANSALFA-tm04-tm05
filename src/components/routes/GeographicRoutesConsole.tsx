import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, LineString, Point } from 'geojson';
import {
  ArrowDown,
  ArrowUp,
  Bus,
  Check,
  CircleHelp,
  ExternalLink,
  Layers,
  MapPin,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  Save,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { fetchAuditedSuite } from '../../services/optimizationApi';
import {
  createStop,
  fetchGeographicRoutes,
  geocodeStop,
  rebuildRoute,
  removeStop,
  saveStop,
  validateStop,
} from '../../services/geographicApi';
import type { RouteCode } from '../../types';
import type {
  GeographicDirection,
  GeographicRoute,
  GeographicRoutesResponse,
  GeographicStop,
  RouteDirectionCode,
} from '../../types/geographic';

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const ROUTE_IDS: RouteCode[] = ['TM-04', 'TM-05'];
const DIRECTIONS: RouteDirectionCode[] = ['ida', 'vuelta'];
const MAX_ANIMATED_BUSES = 10;
const EMPTY_ROUTES: GeographicRoute[] = [];
const VEHICLE_COLORS: Record<string, string> = {
  County: '#38bdf8',
  Rosa: '#f472b6',
  Coaster: '#fbbf24',
};

maplibregl.setWorkerUrl(maplibreWorkerUrl);

type ToggleState = {
  routes: RouteCode[];
  directions: RouteDirectionCode[];
  stops: boolean;
  vehicles: boolean;
};

interface SolverAllocation {
  code: string;
  vehicle: string;
  route: RouteCode;
  timeBand: string;
  rounds: number;
}

function routeDirection(route: GeographicRoute, direction: RouteDirectionCode) {
  return direction === 'ida' ? route.ida : route.vuelta;
}

function routeColor(routeId: RouteCode, direction: RouteDirectionCode, routes: GeographicRoute[]) {
  const route = routes.find((item) => item.id === routeId);
  return direction === 'ida' ? route?.color ?? '#38bdf8' : route?.vueltaColor ?? '#c084fc';
}

function formatStatus(status: GeographicStop['status']) {
  return {
    pendiente: 'Pendiente',
    geocodificado_automaticamente: 'Geocodificado · requiere revisión',
    revisado: 'Revisado',
    validado: 'Validado',
  }[status];
}

function routeCoordinates(direction: GeographicDirection): [number, number][] {
  const coordinates: [number, number][] = [];
  for (const segment of direction.segments) {
    if (!segment.geometry || segment.geometry.coordinates.length < 2) return [];
    for (const coordinate of segment.geometry.coordinates) {
      const previous = coordinates.at(-1);
      if (!previous || previous[0] !== coordinate[0] || previous[1] !== coordinate[1]) {
        coordinates.push(coordinate);
      }
    }
  }
  return coordinates;
}

function pointAtProgress(coordinates: [number, number][], progress: number) {
  if (coordinates.length < 2) return null;
  const distances = [0];
  for (let index = 1; index < coordinates.length; index += 1) {
    const [lngA, latA] = coordinates[index - 1];
    const [lngB, latB] = coordinates[index];
    distances.push(
      distances[index - 1] + Math.hypot((lngB - lngA) * Math.cos((latA * Math.PI) / 180), latB - latA),
    );
  }
  const total = distances.at(-1) ?? 0;
  const target = Math.max(0, Math.min(1, progress)) * total;
  const index = Math.max(1, distances.findIndex((distance) => distance >= target));
  const span = distances[index] - distances[index - 1] || 1;
  const fraction = Math.max(0, Math.min(1, (target - distances[index - 1]) / span));
  const [lngA, latA] = coordinates[index - 1];
  const [lngB, latB] = coordinates[index];
  return {
    coordinates: [lngA + (lngB - lngA) * fraction, latA + (latB - latA) * fraction] as [number, number],
    bearing: (Math.atan2(lngB - lngA, latB - latA) * 180) / Math.PI,
  };
}

function busElement(color: string) {
  const element = document.createElement('div');
  element.className = 'geo-bus-marker';
  element.innerHTML = `<span class="geo-bus-marker__body" style="--bus-color:${color}"><svg viewBox="0 0 42 24" aria-hidden="true"><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2h22.7a4 4 0 0 1 3.2 1.6l4.8 6.5a3 3 0 0 1 .6 1.8v6.6A2.5 2.5 0 0 1 36.3 21h-2.1a4 4 0 0 1-7.5 0h-11a4 4 0 0 1-7.5 0H6.5A2.5 2.5 0 0 1 4 18.5z" fill="var(--bus-color)" stroke="#fff" stroke-width="1.5"/><path d="M8 5h8v6H8zm11 0h9v6h-9zm10 0h1.7l3.8 6H29z" fill="#122033"/><circle cx="11.5" cy="19" r="2" fill="#102033" stroke="#fff" stroke-width="1"/><circle cx="30.5" cy="19" r="2" fill="#102033" stroke="#fff" stroke-width="1"/></svg></span>`;
  return element;
}

function mapData(
  routes: GeographicRoute[],
  toggles: ToggleState,
  demo: boolean,
  revealCount: number,
): {
  lines: Feature<LineString>[];
  stops: Feature<Point>[];
} {
  const lines: Feature<LineString>[] = [];
  const stops: Feature<Point>[] = [];
  for (const route of routes) {
    for (const direction of DIRECTIONS) {
      if (!toggles.routes.includes(route.id) || !toggles.directions.includes(direction)) continue;
      const data = routeDirection(route, direction);
      for (const segment of data.segments) {
        if (!segment.geometry || (demo && route.id === 'TM-04' && direction === 'ida' && segment.fromOrder > revealCount)) {
          continue;
        }
        if (demo && (route.id !== 'TM-04' || direction !== 'ida') && revealCount < 1) continue;
        if (demo && route.id === 'TM-05' && segment.fromOrder > revealCount) continue;
        lines.push({
          type: 'Feature',
          geometry: segment.geometry,
          properties: {
            routeId: route.id,
            direction,
            color: routeColor(route.id, direction, routes),
            fromOrder: segment.fromOrder,
            segmentId: segment.id,
          },
        });
      }
      if (!toggles.stops) continue;
      for (const stop of data.stops) {
        if (stop.lat === null || stop.lng === null) continue;
        if (demo && stop.order > revealCount + 1) continue;
        stops.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [stop.lng, stop.lat] },
          properties: {
            routeId: route.id,
            direction,
            stopId: stop.id,
            name: stop.name,
            order: stop.order,
            status: stop.status,
            terminal: stop.order === 1 || stop.order === data.stops.length,
            color: routeColor(route.id, direction, routes),
          },
        });
      }
    }
  }
  return { lines, stops };
}

export function GeographicRoutesConsole() {
  const [data, setData] = useState<GeographicRoutesResponse | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<RouteCode>('TM-04');
  const [directionId, setDirectionId] = useState<RouteDirectionCode>('ida');
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [toggleState, setToggleState] = useState<ToggleState>({
    routes: ['TM-04'],
    directions: ['ida'],
    stops: true,
    vehicles: true,
  });
  const [allocations, setAllocations] = useState<SolverAllocation[]>([]);
  const [routeMargins, setRouteMargins] = useState<Partial<Record<RouteCode, number>>>({});
  const [dailyMargin, setDailyMargin] = useState<number | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [animationPlaying, setAnimationPlaying] = useState(false);
  const [animationSpeed, setAnimationSpeed] = useState(1);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [followVehicle, setFollowVehicle] = useState(false);
  const [demoActive, setDemoActive] = useState(false);
  const [demoReveal, setDemoReveal] = useState(0);
  const [stopDrafts, setStopDrafts] = useState<Record<string, { name: string; reference: string }>>({});
  const [newStopName, setNewStopName] = useState('');
  const [candidateIndex, setCandidateIndex] = useState('');
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const editorMarkerRef = useRef<maplibregl.Marker | null>(null);
  const animationMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const animationProgressRef = useRef(0);

  const routeList = data?.routes ?? EMPTY_ROUTES;
  const route = routeList.find((item) => item.id === selectedRouteId) ?? null;
  const directionData = route ? routeDirection(route, directionId) : null;
  const selectedStop = directionData?.stops.find((stop) => stop.id === selectedStopId) ?? null;
  const nameDraft = selectedStop ? stopDrafts[selectedStop.id]?.name ?? selectedStop.name : '';
  const referenceDraft = selectedStop
    ? stopDrafts[selectedStop.id]?.reference ?? selectedStop.reference
    : '';
  const selectedSegment = directionData?.segments.find((segment) => segment.id === selectedSegmentId) ?? null;
  const selectedSegmentStart = selectedSegment
    ? directionData?.stops.find((stop) => stop.id === selectedSegment.fromStopId)
    : null;
  const selectedSegmentEnd = selectedSegment
    ? directionData?.stops.find((stop) => stop.id === selectedSegment.toStopId)
    : null;
  const mapFeatures = useMemo(
    () => mapData(routeList, toggleState, demoActive, demoReveal),
    [routeList, toggleState, demoActive, demoReveal],
  );
  const vehicleList = useMemo(() => {
    const available = allocations
      .filter((allocation) => allocation.route === selectedRouteId && allocation.rounds > 0)
      .sort((a, b) => a.code.localeCompare(b.code));
    const total = available.reduce((sum, allocation) => sum + allocation.rounds, 0);
    const sampleCount = Math.min(MAX_ANIMATED_BUSES, Math.ceil(total));
    return Array.from({ length: sampleCount }, (_, index) => {
      const target = ((index + 0.5) / sampleCount) * total;
      let cumulative = 0;
      const allocation =
        available.find((item) => {
          cumulative += item.rounds;
          return target <= cumulative;
        }) ?? available.at(-1);
      return allocation ? { ...allocation, id: `${allocation.code}-${index}` } : null;
    }).filter((item): item is SolverAllocation & { id: string } => item !== null);
  }, [allocations, selectedRouteId]);
  const refresh = useCallback(async () => {
    const response = await fetchGeographicRoutes();
    setData(response);
    return response;
  }, []);

  const runAction = useCallback(
    async (operation: () => Promise<GeographicRoutesResponse>) => {
      setIsBusy(true);
      setError(null);
      try {
        const response = await operation();
        setData(response);
        return response;
      } catch (actionError) {
        setError(actionError instanceof Error ? actionError.message : 'Error inesperado en la API geográfica.');
        return null;
      } finally {
        setIsBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    fetchGeographicRoutes()
      .then((response) => {
        if (active) setData(response);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'No se pudieron cargar las rutas.');
      });
    fetchAuditedSuite()
      .then((suite) => {
        if (!active) return;
        const mode = suite.modes.find((item) => item.id === 'milp_global');
        setAllocations(mode?.allocations ?? []);
        setDailyMargin(mode?.dailyContributionMargin ?? null);
        const margins: Partial<Record<RouteCode, number>> = {};
        for (const item of mode?.routeBreakdown ?? []) {
          if (item.label === 'TM-04' || item.label === 'TM-05') {
            margins[item.label] = item.estimatedMargin;
          }
        }
        setRouteMargins(margins);
      })
      .catch(() => {
        if (active) setError((current) => current ?? 'No se pudo consultar la asignación del solver; la animación no estará disponible.');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: MAP_STYLE,
      center: [-75.205, -12.07],
      zoom: 11,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');
    map.on('load', () => {
      map.addSource('geo-routes', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addSource('geo-stops', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'geo-route-casing',
        type: 'line',
        source: 'geo-routes',
        paint: { 'line-color': '#07111f', 'line-width': 7, 'line-opacity': 0.8 },
      });
      map.addLayer({
        id: 'geo-route-lines',
        type: 'line',
        source: 'geo-routes',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3.6,
          'line-opacity': 0.95,
        },
      });
      map.addLayer({
        id: 'geo-stop-points',
        type: 'circle',
        source: 'geo-stops',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'terminal'], true], 7, 4],
          'circle-color': [
            'match',
            ['get', 'status'],
            'validado',
            '#22c55e',
            'revisado',
            '#f8fafc',
            'geocodificado_automaticamente',
            '#fbbf24',
            '#64748b',
          ],
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 2,
        },
      });
      map.addLayer({
        id: 'geo-stop-labels',
        type: 'symbol',
        source: 'geo-stops',
        minzoom: 13,
        layout: {
          'text-field': ['concat', ['get', 'order'], '. ', ['get', 'name']],
          'text-font': ['Open Sans Regular'],
          'text-size': 11,
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': '#0b1320',
          'text-halo-width': 1.5,
        },
      });
      map.on('click', 'geo-stop-points', (event: maplibregl.MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const featureStopId = feature?.properties?.stopId;
        const featureRouteId = feature?.properties?.routeId as RouteCode | undefined;
        const featureDirection = feature?.properties?.direction as RouteDirectionCode | undefined;
        if (!featureStopId || !featureRouteId || !featureDirection) return;
        setSelectedRouteId(featureRouteId);
        setDirectionId(featureDirection);
        setSelectedStopId(featureStopId);
        setCandidateIndex('');
      });
      map.on('click', 'geo-route-lines', (event: maplibregl.MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const segmentId = feature?.properties?.segmentId;
        const featureRouteId = feature?.properties?.routeId as RouteCode | undefined;
        const featureDirection = feature?.properties?.direction as RouteDirectionCode | undefined;
        if (!segmentId || !featureRouteId || !featureDirection) return;
        setSelectedRouteId(featureRouteId);
        setDirectionId(featureDirection);
        setSelectedStopId(null);
        setSelectedSegmentId(segmentId);
      });
      map.on('mouseenter', 'geo-stop-points', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'geo-stop-points', () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('error', (event: maplibregl.ErrorEvent) => {
        const message = event.error?.message;
        if (message) setMapError(message);
      });
      setMapLoaded(true);
    });
    map.on('style.load', () => setMapError(null));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const lineSource = map.getSource('geo-routes') as maplibregl.GeoJSONSource | undefined;
    const stopSource = map.getSource('geo-stops') as maplibregl.GeoJSONSource | undefined;
    lineSource?.setData({ type: 'FeatureCollection', features: mapFeatures.lines });
    stopSource?.setData({ type: 'FeatureCollection', features: mapFeatures.stops });
    const lineVisible =
      toggleState.routes.length > 0 && toggleState.directions.length > 0 ? 'visible' : 'none';
    const stopVisible = toggleState.stops && lineVisible === 'visible' ? 'visible' : 'none';
    for (const layer of ['geo-route-casing', 'geo-route-lines']) {
      if (map.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', lineVisible);
    }
    for (const layer of ['geo-stop-points', 'geo-stop-labels']) {
      if (map.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', stopVisible);
    }
    const lineFilter = [
      'all',
      ['in', ['get', 'routeId'], ['literal', toggleState.routes]],
      ['in', ['get', 'direction'], ['literal', toggleState.directions]],
    ] as maplibregl.FilterSpecification;
    if (map.getLayer('geo-route-lines')) map.setFilter('geo-route-lines', lineFilter);
    if (map.getLayer('geo-route-casing')) map.setFilter('geo-route-casing', lineFilter);
    if (map.getLayer('geo-stop-points')) map.setFilter('geo-stop-points', lineFilter);
    if (map.getLayer('geo-stop-labels')) map.setFilter('geo-stop-labels', lineFilter);
  }, [mapLoaded, mapFeatures, toggleState]);

  useEffect(() => {
    const map = mapRef.current;
    editorMarkerRef.current?.remove();
    editorMarkerRef.current = null;
    if (!map || !mapLoaded || !selectedStop || selectedStop.lat === null || selectedStop.lng === null) return;
    const marker = new maplibregl.Marker({ color: '#f8fafc', draggable: true, scale: 1.15 })
      .setLngLat([selectedStop.lng, selectedStop.lat])
      .addTo(map);
    marker.on('dragend', () => {
      const position = marker.getLngLat();
      void runAction(() =>
        saveStop(selectedRouteId, selectedStop.id, directionId, { lat: position.lat, lng: position.lng }),
      );
    });
    editorMarkerRef.current = marker;
    return () => {
      marker.remove();
      editorMarkerRef.current = null;
    };
  }, [mapLoaded, runAction, selectedStop, selectedRouteId, directionId]);

  useEffect(() => {
    const map = mapRef.current;
    const selectedDirection = directionData;
    if (!map || !mapLoaded || !selectedDirection) return;
    if (selectedStop?.lat !== null && selectedStop?.lng !== null && selectedStop) {
      map.flyTo({ center: [selectedStop.lng, selectedStop.lat], zoom: Math.max(map.getZoom(), 14) });
      return;
    }
    const located = selectedDirection.stops.filter(
      (stop): stop is GeographicStop & { lat: number; lng: number } =>
        stop.lat !== null && stop.lng !== null,
    );
    if (located.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      located.forEach((stop) => bounds.extend([stop.lng, stop.lat]));
      map.fitBounds(bounds, { padding: 48, maxZoom: 12.5, duration: 900 });
    } else if (located.length === 1) {
      map.flyTo({ center: [located[0].lng, located[0].lat], zoom: 12.5 });
    }
  }, [mapLoaded, selectedStop, directionData]);

  useEffect(() => {
    const map = mapRef.current;
    const activeMarkers = animationMarkersRef.current;
    const path = directionData ? routeCoordinates(directionData) : [];
    activeMarkers.forEach((marker) => marker.remove());
    activeMarkers.clear();
    if (!map || !mapLoaded || !toggleState.vehicles || path.length < 2 || vehicleList.length === 0) return;

    const markers = vehicleList.map((vehicle, index) => {
      const element = busElement(VEHICLE_COLORS[vehicle.vehicle] ?? '#e2e8f0');
      element.title = `${vehicle.code} · ${vehicle.vehicle}: ${vehicle.rounds} vueltas (solver)`;
      element.addEventListener('click', () => {
        setSelectedVehicleId(vehicle.id);
        setFollowVehicle(true);
      });
      const marker = new maplibregl.Marker({ element, anchor: 'center', rotationAlignment: 'map' })
        .setLngLat(path[0])
        .addTo(map);
      activeMarkers.set(vehicle.id, marker);
      return { vehicle, element, marker, offset: index / Math.max(vehicleList.length, 1) };
    });
    let frame = 0;
    let lastTimestamp: number | null = null;
    const animate = (timestamp: number) => {
      if (lastTimestamp !== null) {
        const elapsed = timestamp - lastTimestamp;
        animationProgressRef.current = (animationProgressRef.current + elapsed / (52000 / animationSpeed)) % 1;
      }
      lastTimestamp = timestamp;
      for (const item of markers) {
        const progress = (animationProgressRef.current + item.offset) % 1;
        const location = pointAtProgress(path, progress);
        if (!location) continue;
        item.marker.setLngLat(location.coordinates);
        const body = item.element.querySelector<HTMLElement>('.geo-bus-marker__body');
        if (body) body.style.transform = `rotate(${location.bearing - 90}deg)`;
        if (followVehicle && selectedVehicleId === item.vehicle.id) {
          map.jumpTo({ center: location.coordinates });
        }
      }
      if (animationPlaying) frame = requestAnimationFrame(animate);
    };
    animate(performance.now());
    return () => {
      cancelAnimationFrame(frame);
      activeMarkers.forEach((marker) => marker.remove());
      activeMarkers.clear();
    };
  }, [
    animationPlaying,
    animationSpeed,
    directionData,
    directionId,
    followVehicle,
    mapLoaded,
    routeList,
    selectedRouteId,
    selectedVehicleId,
    toggleState.vehicles,
    vehicleList,
  ]);

  useEffect(() => {
    if (!demoActive) return;
    let switched = false;
    let revealCount = 0;
    const revealTimer = window.setInterval(() => {
      revealCount += 1;
      if (!switched && revealCount >= 67) {
        switched = true;
        revealCount = 0;
        setSelectedRouteId('TM-05');
        setDirectionId('ida');
        setToggleState({ routes: ['TM-05'], directions: ['ida'], stops: true, vehicles: true });
      } else if (switched && revealCount >= 46) {
        window.clearInterval(revealTimer);
        setDemoActive(false);
        setAnimationPlaying(false);
      }
      setDemoReveal(revealCount);
    }, 140);
    return () => window.clearInterval(revealTimer);
  }, [demoActive]);

  const runRefresh = useCallback(async () => {
    setIsBusy(true);
    setError(null);
    try {
      await refresh();
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Error al actualizar los recorridos.');
    } finally {
      setIsBusy(false);
    }
  }, [refresh]);

  const toggleRoute = (routeId: RouteCode) => {
    setToggleState((current) => ({
      ...current,
      routes: current.routes.includes(routeId)
        ? current.routes.filter((item) => item !== routeId)
        : [...current.routes, routeId],
    }));
  };
  const toggleDirection = (direction: RouteDirectionCode) => {
    setToggleState((current) => ({
      ...current,
      directions: current.directions.includes(direction)
        ? current.directions.filter((item) => item !== direction)
        : [...current.directions, direction],
    }));
  };

  const saveDraft = () => {
    if (!selectedStop || !nameDraft.trim()) return;
    void runAction(() =>
      saveStop(selectedRouteId, selectedStop.id, directionId, {
        name: nameDraft.trim(),
        reference: referenceDraft.trim(),
      }),
    );
  };

  const moveStop = (change: number) => {
    if (!selectedStop || !directionData) return;
    const nextOrder = selectedStop.order + change;
    if (nextOrder < 1 || nextOrder > directionData.stops.length) return;
    void runAction(() =>
      saveStop(selectedRouteId, selectedStop.id, directionId, { order: nextOrder }),
    );
  };

  const addNewStop = () => {
    if (!newStopName.trim() || !directionData) return;
    if (!window.confirm(`¿Agregar "${newStopName.trim()}" al recorrido ${selectedRouteId} ${directionId}?`)) return;
    void runAction(async () => {
      const response = await createStop(
        selectedRouteId,
        directionId,
        newStopName.trim(),
        directionData.stops.length + 1,
      );
      setNewStopName('');
      return response;
    });
  };

  const deleteSelectedStop = () => {
    if (!selectedStop) return;
    if (!window.confirm(`¿Eliminar el paradero "${selectedStop.name}"? Esta acción se guardará en el backend.`)) return;
    void runAction(async () => {
      const response = await removeStop(selectedRouteId, selectedStop.id, directionId);
      setSelectedStopId(null);
      return response;
    });
  };

  const selectStop = (stop: GeographicStop) => {
    setSelectedStopId(stop.id);
    setCandidateIndex('');
    setSelectedSegmentId(null);
  };

  const updateSelectedDraft = (field: 'name' | 'reference', value: string) => {
    if (!selectedStop) return;
    setStopDrafts((current) => ({
      ...current,
      [selectedStop.id]: {
        name: field === 'name' ? value : nameDraft,
        reference: field === 'reference' ? value : referenceDraft,
      },
    }));
  };

  const statusColor: Record<GeographicStop['status'], string> = {
    pendiente: 'bg-slate-500/20 text-slate-300',
    geocodificado_automaticamente: 'bg-amber-400/15 text-amber-300',
    revisado: 'bg-sky-400/15 text-sky-300',
    validado: 'bg-emerald-400/15 text-emerald-300',
  };

  return (
    <section className="space-y-4 rounded-2xl bg-[#0B1320] p-4 text-slate-100 shadow-xl sm:p-5" aria-label="Editor geográfico de recorridos">
      <header className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sky-300">
            <RouteIcon className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">Centro de operaciones geográficas</h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Recorridos referenciales de 2019 · correcciones persistidas en FastAPI · sin GPS en vivo
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (demoActive) {
                setDemoActive(false);
                setAnimationPlaying(false);
                return;
              }
              setSelectedRouteId('TM-04');
              setDirectionId('ida');
              setToggleState({ routes: ['TM-04'], directions: ['ida'], stops: true, vehicles: true });
              setAnimationPlaying(true);
              setDemoReveal(0);
              setDemoActive(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
          >
            {demoActive ? <Pause size={15} /> : <Play size={15} />}
            {demoActive ? 'Detener demostración' : 'Recorrido de TRANSALFA'}
          </button>
          <button
            type="button"
            onClick={() => void runRefresh()}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw size={14} className={isBusy ? 'animate-spin' : ''} />
            Actualizar datos
          </button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs text-slate-400">
          Ruta para editar
          <select
            value={selectedRouteId}
            onChange={(event) => {
              const nextRoute = event.target.value as RouteCode;
              setSelectedRouteId(nextRoute);
              setSelectedStopId(null);
              setSelectedSegmentId(null);
            }}
            className="mt-1 block w-full rounded-lg border border-slate-700 bg-[#111d2d] px-3 py-2 text-sm text-white"
          >
            {routeList.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-400">
          Sentido
          <select
            value={directionId}
            onChange={(event) => {
              setDirectionId(event.target.value as RouteDirectionCode);
              setSelectedStopId(null);
              setSelectedSegmentId(null);
            }}
            className="mt-1 block w-full rounded-lg border border-slate-700 bg-[#111d2d] px-3 py-2 text-sm text-white"
          >
            <option value="ida">Ida · origen → destino</option>
            <option value="vuelta">Vuelta · destino → origen</option>
          </select>
        </label>
        <div className="rounded-lg border border-slate-800 bg-[#111d2d] px-3 py-2">
          <span className="text-xs text-slate-400">Paraderos · geografía</span>
          <p className="mt-1 font-mono text-sm text-white">
            {directionData?.metrics.validatedStops ?? 0} validados / {directionData?.metrics.totalStops ?? 0} ·{' '}
            {directionData?.metrics.reconstructedDistanceKm.toFixed(2) ?? '0.00'} km reconstruidos
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {directionData?.metrics.autoGeocodedStops ?? 0} geocodificados · {directionData?.metrics.reviewedStops ?? 0} revisados ·{' '}
            {directionData?.metrics.reconstructedSegments ?? 0}/{directionData?.metrics.totalSegments ?? 0} segmentos
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#111d2d] px-3 py-2">
          <span className="text-xs text-slate-400">Programación matemática</span>
          <p className="mt-1 font-mono text-sm text-white">
            {allocations.filter((item) => item.route === selectedRouteId).reduce((sum, item) => sum + item.rounds, 0).toFixed(0)} vueltas · X(i,j)
          </p>
          <p className="mt-0.5 text-[10px] text-emerald-300">
            Margen de contribución: S/ {routeMargins[selectedRouteId]?.toFixed(2) ?? '—'}
            {dailyMargin !== null && <span className="text-slate-500"> · total modelo S/ {dailyMargin.toFixed(2)}</span>}
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(330px,0.8fr)]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-800 bg-[#111d2d] p-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300"><Layers size={14} /> Capas</span>
            {ROUTE_IDS.map((routeId) => (
              <label key={routeId} className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={toggleState.routes.includes(routeId)} onChange={() => toggleRoute(routeId)} />
                <span style={{ color: routeList.find((item) => item.id === routeId)?.color }}>{routeId}</span>
              </label>
            ))}
            {DIRECTIONS.map((direction) => (
              <label key={direction} className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={toggleState.directions.includes(direction)} onChange={() => toggleDirection(direction)} />
                <span>{direction === 'ida' ? 'Ida' : 'Vuelta'}</span>
              </label>
            ))}
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={toggleState.stops}
                onChange={(event) => setToggleState((current) => ({ ...current, stops: event.target.checked }))}
              />
              Paraderos
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={toggleState.vehicles}
                onChange={(event) => setToggleState((current) => ({ ...current, vehicles: event.target.checked }))}
              />
              Vehículos
            </label>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-slate-800">
            <div ref={mapContainerRef} className="h-[470px] w-full bg-[#101927]" aria-label="Mapa de recorridos TM-04 y TM-05" />
            {!mapFeatures.lines.length && !mapFeatures.stops.length && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="max-w-sm rounded-xl border border-slate-700/80 bg-[#0b1320]/90 p-4 text-center shadow-xl backdrop-blur">
                  <MapPin className="mx-auto mb-2 h-6 w-6 text-amber-300" />
                  <p className="text-sm font-semibold text-white">Aún no hay puntos geográficos cargados</p>
                  <p className="mt-1 text-xs text-slate-300">
                    Los paraderos permanecen pendientes hasta geocodificarse y revisarse. No se dibujan coordenadas inventadas.
                  </p>
                </div>
              </div>
            )}
            {mapError && (
              <div className="absolute left-3 top-3 max-w-sm rounded-lg border border-red-400/30 bg-red-950/90 px-3 py-2 text-xs text-red-100">
                Error al cargar el mapa base: {mapError}
              </div>
            )}
            <div className="absolute bottom-3 right-3 rounded-lg border border-slate-600/80 bg-[#0b1320]/85 px-3 py-2 text-[10px] text-slate-300 backdrop-blur">
              <span className="mr-3"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-500" />Pendiente</span>
              <span className="mr-3"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-300" />Auto</span>
              <span className="mr-3"><i className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-300" />Revisado</span>
              <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400" />Validado</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-[#111d2d] p-3">
            <button
              type="button"
              onClick={() => setAnimationPlaying((playing) => !playing)}
              disabled={!vehicleList.length || !directionData || !routeCoordinates(directionData).length}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {animationPlaying ? <Pause size={14} /> : <Play size={14} />}
              {animationPlaying ? 'Pausar flota' : 'Reproducir flota'}
            </button>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Velocidad
              <input
                type="range"
                min="0.5"
                max="3"
                step="0.5"
                value={animationSpeed}
                onChange={(event) => setAnimationSpeed(Number(event.target.value))}
                className="accent-sky-400"
              />
              {animationSpeed}×
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={followVehicle} onChange={(event) => setFollowVehicle(event.target.checked)} />
              Seguir vehículo seleccionado
            </label>
            <span className="text-[11px] text-slate-500">
              Muestra de {vehicleList.length}/{MAX_ANIMATED_BUSES} buses · vueltas asignadas del solver, no horarios/GPS reales.
            </span>
          </div>
          {vehicleList.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {vehicleList.map((vehicle) => (
                <button
                  type="button"
                  key={vehicle.id}
                  onClick={() => {
                    setSelectedVehicleId(vehicle.id);
                    setFollowVehicle(true);
                  }}
                  className={`rounded-md border px-2 py-1 text-[10px] ${selectedVehicleId === vehicle.id ? 'border-sky-300 text-sky-200' : 'border-slate-700 text-slate-400'}`}
                >
                  {vehicle.code} · {vehicle.vehicle} · {vehicle.rounds} vueltas
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <section className="rounded-xl border border-slate-800 bg-[#111d2d] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Editor de recorridos</h3>
              <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-300">
                {directionData?.metrics.pendingStops ?? 0} pendientes
              </span>
            </div>
            <div className="max-h-48 space-y-1 overflow-auto pr-1">
              {directionData?.stops.map((stop) => (
                <button
                  type="button"
                  key={stop.id}
                  onClick={() => selectStop(stop)}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs ${selectedStopId === stop.id ? 'bg-sky-400/15 text-white ring-1 ring-sky-400/50' : 'text-slate-300 hover:bg-slate-800'}`}
                >
                  <span className="w-6 shrink-0 text-right font-mono text-[10px] text-slate-500">{stop.order}</span>
                  <span className="min-w-0 flex-1 truncate">{stop.name}</span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${stop.status === 'validado' ? 'bg-emerald-400' : stop.status === 'revisado' ? 'bg-sky-300' : stop.status === 'geocodificado_automaticamente' ? 'bg-amber-300' : 'bg-slate-500'}`} />
                </button>
              ))}
            </div>
          </section>

          {selectedStop && (
            <section className="space-y-3 rounded-xl border border-slate-800 bg-[#111d2d] p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Paradero {selectedStop.order}</h3>
                <span className={`rounded-full px-2 py-1 text-[10px] ${statusColor[selectedStop.status]}`}>
                  {formatStatus(selectedStop.status)}
                </span>
              </div>
              <label className="block text-[11px] text-slate-400">
                Nombre
                <input value={nameDraft} onChange={(event) => updateSelectedDraft('name', event.target.value)} className="mt-1 w-full rounded-md border border-slate-700 bg-[#0b1320] px-2.5 py-2 text-xs text-white" />
              </label>
              <label className="block text-[11px] text-slate-400">
                Referencia vial / dirección
                <input value={referenceDraft} onChange={(event) => updateSelectedDraft('reference', event.target.value)} className="mt-1 w-full rounded-md border border-slate-700 bg-[#0b1320] px-2.5 py-2 text-xs text-white" />
              </label>
              <div className="text-[10px] leading-relaxed text-slate-400">
                {selectedStop.lat === null || selectedStop.lng === null
                  ? 'Sin coordenadas. Geocodifica este punto para ver alternativas.'
                  : `Lat ${selectedStop.lat.toFixed(6)} · Lon ${selectedStop.lng.toFixed(6)}`}
              </div>
              {selectedStop.source && (
                selectedStop.source.startsWith('http') ? (
                  <a href={selectedStop.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] text-sky-300 hover:text-sky-200">
                    Fuente de esta coordenada <ExternalLink size={10} />
                  </a>
                ) : (
                  <p className="text-[10px] text-slate-500">{selectedStop.source}</p>
                )
              )}
              {selectedStop.notes && <p className="text-[10px] leading-relaxed text-amber-200/80">{selectedStop.notes}</p>}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={saveDraft} disabled={isBusy || !nameDraft.trim()} className="inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-400 px-2 py-2 text-[11px] font-bold text-slate-950 disabled:opacity-40">
                  <Save size={13} /> Guardar cambios
                </button>
                <button type="button" onClick={() => void runAction(() => geocodeStop(selectedRouteId, selectedStop.id, directionId))} disabled={isBusy || selectedStop.status === 'validado'} className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-700 px-2 py-2 text-[11px] text-slate-200 disabled:opacity-40">
                  <MapPin size={13} /> Buscar en OSM
                </button>
                <button type="button" onClick={() => void runAction(() => validateStop(selectedRouteId, directionId, selectedStop.id))} disabled={isBusy || selectedStop.lat === null} className="inline-flex items-center justify-center gap-1.5 rounded-md border border-emerald-700/70 px-2 py-2 text-[11px] text-emerald-200 disabled:opacity-40">
                  <Check size={13} /> Marcar validado
                </button>
                <button type="button" onClick={deleteSelectedStop} disabled={isBusy} className="inline-flex items-center justify-center gap-1.5 rounded-md border border-red-900/70 px-2 py-2 text-[11px] text-red-200 disabled:opacity-40">
                  <Trash2 size={13} /> Eliminar
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500">Reordenar:</span>
                <button type="button" onClick={() => moveStop(-1)} disabled={isBusy || selectedStop.order <= 1} aria-label="Mover paradero arriba" className="rounded border border-slate-700 p-1.5 text-slate-300 disabled:opacity-30"><ArrowUp size={13} /></button>
                <button type="button" onClick={() => moveStop(1)} disabled={isBusy || selectedStop.order >= (directionData?.stops.length ?? 0)} aria-label="Mover paradero abajo" className="rounded border border-slate-700 p-1.5 text-slate-300 disabled:opacity-30"><ArrowDown size={13} /></button>
              </div>
              {selectedStop.candidates.length > 0 && (
                <div className="space-y-2 border-t border-slate-800 pt-2">
                  <label className="block text-[10px] text-slate-400">
                    Alternativas Nominatim — escoger y revisar
                    <select value={candidateIndex} onChange={(event) => setCandidateIndex(event.target.value)} className="mt-1 w-full rounded-md border border-slate-700 bg-[#0b1320] px-2 py-2 text-[10px] text-white">
                      <option value="">Selecciona un resultado</option>
                      {selectedStop.candidates.map((candidate, index) => (
                        <option key={`${candidate.lat},${candidate.lng}`} value={index}>
                          {candidate.score.toFixed(0)} pts · {candidate.district ?? 'sin distrito'} · {candidate.displayName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={candidateIndex === '' || isBusy}
                    onClick={() => void runAction(() => saveStop(selectedRouteId, selectedStop.id, directionId, { selectedCandidateIndex: Number(candidateIndex) }))}
                    className="w-full rounded-md border border-amber-700/70 px-2 py-2 text-[10px] text-amber-200 disabled:opacity-40"
                  >
                    Usar alternativa como revisada
                  </button>
                </div>
              )}
            </section>
          )}

          <section className="space-y-2 rounded-xl border border-slate-800 bg-[#111d2d] p-3">
            <h3 className="text-sm font-bold text-white">Segmentos viales</h3>
            <p className="text-[10px] leading-relaxed text-slate-400">
              OSRM sigue la red vial de OpenStreetMap. Los nombres de calles calculados se contrastan visualmente con el itinerario documentado; discrepancias requieren revisión.
            </p>
            {selectedSegment && (
              <div className="rounded-md border border-slate-700 bg-[#0b1320] p-2 text-[10px]">
                <p className="font-semibold text-white">{selectedSegment.fromOrder} → {selectedSegment.toOrder}</p>
                <p className="mt-1 text-slate-400">{selectedSegment.distanceKm?.toFixed(2) ?? '—'} km · {selectedSegment.status}</p>
                <p className="mt-1 text-slate-400">
                  Esperado: {selectedSegmentStart?.itineraryHint ?? '—'} → {selectedSegmentEnd?.itineraryHint ?? '—'}
                </p>
                {selectedSegment.osrmStreets.length > 0 && <p className="mt-1 text-slate-400">{selectedSegment.osrmStreets.join(' → ')}</p>}
                <p className="mt-1 text-slate-500">
                  Contraste con itinerario: {selectedSegment.itineraryMatched === null ? 'pendiente de revisión' : selectedSegment.itineraryMatched ? 'coincide' : 'discrepancia'}
                </p>
                {selectedSegment.observations && <p className="mt-1 text-amber-200">{selectedSegment.observations}</p>}
              </div>
            )}
              <div className="max-h-20 space-y-1 overflow-auto">
                {directionData?.diagnostics.map((issue) => (
                  <p key={issue.id} className={`text-[10px] leading-relaxed ${issue.severity === 'error' ? 'text-red-300' : issue.severity === 'warning' ? 'text-amber-200' : 'text-slate-500'}`}>
                    {issue.message}
                  </p>
                ))}
              </div>
            <div className="max-h-32 space-y-1 overflow-auto">
              {directionData?.segments.map((segment) => (
                <button
                  type="button"
                  key={segment.id}
                  onClick={() => setSelectedSegmentId(segment.id)}
                  className={`flex w-full justify-between rounded px-2 py-1 text-[10px] ${selectedSegmentId === segment.id ? 'bg-sky-400/15 text-sky-100' : 'text-slate-400 hover:bg-slate-800'}`}
                >
                  <span>{segment.fromOrder} → {segment.toOrder} · {directionData.stops[segment.fromOrder - 1]?.name} / {directionData.stops[segment.toOrder - 1]?.name}</span>
                  <span>{segment.distanceKm === null ? segment.status : `${segment.distanceKm.toFixed(1)} km`}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void runAction(() => rebuildRoute(selectedRouteId, directionId, selectedSegment?.id))}
              disabled={isBusy || !directionData?.stops.some((stop) => stop.lat !== null)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 px-2 py-2 text-[11px] text-slate-200 disabled:opacity-40"
            >
              <RefreshCw size={13} /> {selectedSegment ? 'Regenerar segmento seleccionado' : `Reconstruir ${directionId}`}
            </button>
          </section>

          <section className="space-y-2 rounded-xl border border-slate-800 bg-[#111d2d] p-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white"><Plus size={15} /> Agregar paradero</h3>
            <div className="flex gap-2">
              <input value={newStopName} onChange={(event) => setNewStopName(event.target.value)} placeholder="Nombre del paradero" className="min-w-0 flex-1 rounded-md border border-slate-700 bg-[#0b1320] px-2 py-2 text-xs text-white placeholder:text-slate-600" />
              <button type="button" onClick={addNewStop} disabled={isBusy || !newStopName.trim()} className="rounded-md bg-slate-700 px-3 text-xs text-white disabled:opacity-40">Agregar</button>
            </div>
          </section>
        </aside>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-950/50 px-3 py-2 text-xs text-red-200">{error}</div>}
      {route && directionData && (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#111d2d] p-3">
            <h3 className="mb-1 flex items-center gap-2 text-xs font-bold text-slate-200"><Bus size={14} /> {route.code} · {route.name} · {directionData.label}</h3>
            <p className="text-[10px] leading-relaxed text-slate-400">{directionData.itineraryText}</p>
            <p className="mt-2 text-[10px] text-slate-500">{route.historicalScheduleNote}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#111d2d] p-3">
            <h3 className="mb-1 flex items-center gap-2 text-xs font-bold text-slate-200"><CircleHelp size={14} /> Procedencia y limitaciones</h3>
            <p className="text-[10px] leading-relaxed text-slate-400">{data?.referenceDisclaimer}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {data?.sources.map((source) => (
                source.url ? (
                  <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] text-sky-300 hover:text-sky-200">
                    {source.title} <ExternalLink size={10} />
                  </a>
                ) : (
                  <span key={source.id} title={source.notes} className="text-[10px] text-slate-400">
                    {source.title}
                  </span>
                )
              ))}
            </div>
            <p className="mt-2 text-[10px] text-amber-200/80">
              {data?.sources.find((source) => source.id === 'quispe-cama-2020')?.status}
            </p>
          </div>
        </div>
      )}
      <p className="text-[10px] text-slate-600">
        Distancia geográfica reconstruida: {directionData?.metrics.reconstructedDistanceKm.toFixed(2) ?? '0.00'} km. Distancia del modelo:{' '}
        {route?.modeledRoundTripKm ?? '—'} km por vuelta modelada. Los valores no se sustituyen entre sí.
      </p>
    </section>
  );
}
