import type {
  HealthResponse,
  ModelParameters,
  OptimizationModeId,
  SavedScenario,
  SavedScenarioCreate,
  SolveSuiteResponse,
  SolvedModeResult,
} from '../types';

export interface SolveOptimizationRequest {
  scenarioId: string;
  mode: OptimizationModeId;
  parameters: ModelParameters;
}

export const FASTAPI_ENDPOINTS = {
  health: '/api/v1/health',
  baseParameters: '/api/v1/parameters/base',
  auditedResults: '/api/v1/optimization/audited',
  solveMode: '/api/v1/optimization/solve',
  solveSuite: '/api/v1/optimization/solve-suite',
  scenarios: '/api/v1/scenarios',
} as const;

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
      const errBody = (await response.json()) as { detail?: string };
      if (errBody.detail) detail = errBody.detail;
    } catch {
      // Ignore JSON parsing failure on non-JSON error responses
    }
    throw new Error(detail);
  }

  return (await response.json()) as T;
}

export async function checkApiHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>(FASTAPI_ENDPOINTS.health);
}

export async function fetchAuditedSuite(): Promise<SolveSuiteResponse> {
  return requestJson<SolveSuiteResponse>(FASTAPI_ENDPOINTS.auditedResults);
}

export async function solveOptimizationMode(
  payload: SolveOptimizationRequest,
): Promise<SolvedModeResult> {
  return requestJson<SolvedModeResult>(FASTAPI_ENDPOINTS.solveMode, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function solveOptimizationSuite(
  parameters: ModelParameters,
  scenarioId = 'custom',
): Promise<SolveSuiteResponse> {
  return requestJson<SolveSuiteResponse>(FASTAPI_ENDPOINTS.solveSuite, {
    method: 'POST',
    body: JSON.stringify({ scenarioId, parameters }),
  });
}

export async function fetchScenarios(): Promise<SavedScenario[]> {
  const data = await requestJson<{ scenarios: SavedScenario[] }>(FASTAPI_ENDPOINTS.scenarios);
  return data.scenarios;
}

export async function createSavedScenario(payload: SavedScenarioCreate): Promise<SavedScenario> {
  return requestJson<SavedScenario>(FASTAPI_ENDPOINTS.scenarios, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteSavedScenario(scenarioId: string): Promise<void> {
  await requestJson<{ status: string; id: string }>(
    `${FASTAPI_ENDPOINTS.scenarios}/${encodeURIComponent(scenarioId)}`,
    { method: 'DELETE' },
  );
}
