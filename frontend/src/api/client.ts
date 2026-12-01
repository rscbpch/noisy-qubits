// The only place the website talks to the API.
// Fake data is used unless VITE_USE_MOCK=false (see frontend/.env.example).
import { ALGORITHMS, DEVICES } from '../data/algorithms'
import { mockRun } from './mock'
import type {
  AlgorithmInfo, AlgorithmParams, DeviceInfo, QasmResponse, RunCircuitRequest, RunCircuitResponse,
  RunRequest, RunResponse, StatesResponse, ValidateRequest, ValidateResponse,
} from './types'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

// Where the API lives. Empty in development: Vite forwards /api to port 8000.
// When deployed, set VITE_API_URL to the backend address, e.g. https://name.onrender.com
const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** Every API error has the body {"message": "..."}, written for the user. */
async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  const message = (body as { message?: unknown } | null)?.message
  // No message means something else answered, such as the proxy when the API is off.
  return typeof message === 'string'
    ? message
    : `The API returned an error (${response.status}). Is it running?`
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(
      API_URL + path,
      body === undefined
        ? undefined
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
    )
  } catch {
    throw new Error('Cannot reach the API. Is it running?')
  }
  if (!response.ok) throw new Error(await errorMessage(response))
  return (await response.json()) as T
}

export function getAlgorithms(): Promise<AlgorithmInfo[]> {
  return USE_MOCK ? Promise.resolve(ALGORITHMS) : request('/api/algorithms')
}

export function getDevices(): Promise<DeviceInfo[]> {
  return USE_MOCK ? Promise.resolve(DEVICES) : request('/api/devices')
}

/** For features whose logic exists only in Python, so there is no fake version. */
function needsApi<T>(path: string, body: unknown): Promise<T> {
  if (USE_MOCK) return Promise.reject(new Error('This needs the API. It does not work with sample data.'))
  return request(path, body)
}

/** Checks the user's gate text or QASM. */
export function validateCircuit(body: ValidateRequest): Promise<ValidateResponse> {
  return needsApi('/api/circuit/validate', body)
}

export function runCircuit(body: RunCircuitRequest): Promise<RunCircuitResponse> {
  return needsApi('/api/run-circuit', body)
}

export function exportQasm(params: AlgorithmParams): Promise<QasmResponse> {
  return needsApi('/api/qasm', { params })
}

/** The Bloch vectors and state vector of a run: a density matrix, so it needs the API. */
export function getStates(body: RunRequest): Promise<StatesResponse> {
  return needsApi('/api/states', body)
}

export function runTest(body: RunRequest): Promise<RunResponse> {
  return USE_MOCK ? mockRun(body) : request('/api/run', body)
}
