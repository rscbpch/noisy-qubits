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

/** A run that takes longer than this is stopped: the server is overloaded or stuck. */
const TIMEOUT_MS = 120_000

// Problems with the server, not with what the user typed. The website shows these
// in amber with "try again later", so nobody thinks their input is wrong.
// The deployed API runs on a free plan: it sleeps when unused, has little CPU,
// and answers 502/503 while it starts up or when it runs out of memory.
const SERVER = {
  local: 'Cannot reach the API. Is it running? Start it with: uv run uvicorn noisy_qubits.api:app',
  offline: 'You seem to be offline. Check your internet connection and try again.',
  unreachable:
    'Cannot reach the server right now. It runs on a free plan that sleeps when nobody is using it ' +
    'and takes about a minute to wake up. Nothing is wrong with your setup: wait a moment and try again.',
  timeout:
    'The server took too long to answer (over 2 minutes). The free plan has little computing power, ' +
    'so big runs are slow, especially when several people use the site at once. Nothing is wrong with ' +
    'your setup: try again later, or use fewer shots or qubits.',
  tooMany:
    'Too many requests at once. The free server can only handle a few at a time. ' +
    'Wait a minute and try again.',
  busy:
    'The server is busy or still starting up. This is a limit of the free hosting plan, ' +
    'not a problem with your circuit. Try again in a minute.',
  other: 'The server had a problem answering. Try again later.',
} as const

const SERVER_MESSAGES: ReadonlySet<string> = new Set(Object.values(SERVER))

/** True when an error message is about the server (busy, asleep, offline), not the user's input. */
export function isServerProblem(message: string): boolean {
  return SERVER_MESSAGES.has(message)
}

/** API errors have the body {"message": "..."}, written for the user (e.g. invalid input). */
async function errorMessage(response: Response): Promise<string> {
  if (response.status === 429) return SERVER.tooMany
  if ([502, 503, 504].includes(response.status)) return SERVER.busy
  const body: unknown = await response.json().catch(() => null)
  const message = (body as { message?: unknown } | null)?.message
  if (typeof message === 'string') return message
  // No message means something else answered, such as the proxy when the API is off.
  return API_URL ? SERVER.other : SERVER.local
}

async function request<T>(path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(API_URL + path, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body === undefined
        ? {}
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch (reason) {
    if ((reason as Error).name === 'TimeoutError') throw new Error(SERVER.timeout)
    if (!navigator.onLine) throw new Error(SERVER.offline)
    throw new Error(API_URL ? SERVER.unreachable : SERVER.local)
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
