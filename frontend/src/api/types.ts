// API data contract, agreed by Member 1: docs/api-contract.md.
// The Python side is src/noisy_qubits/api/schemas.py.

import type { AlgorithmId } from '../data/aboutContent'

export type { AlgorithmId }

export type DeviceId = 'FakeGuadalupe' | 'FakeKolkata' | 'FakeMontreal'
export type NoiseMode = 'uniform' | 'device'
export type NoiseType = 'depolarizing' | 'bit_flip' | 'phase_flip' | 'amplitude_damping'
export type Verdict = 'PASS' | 'RECOVERED' | 'FAIL'

// ---------- Circuit ----------

export type GateName =
  | 'h' | 'x' | 'y' | 'z' | 's' | 't'
  | 'rx' | 'ry' | 'rz'
  | 'cx' | 'cz' | 'swap' | 'cp' | 'ccx'
  /** 3 or more controls, from a typed Deutsch-Jozsa oracle. */
  | 'mcx'
  | 'measure' | 'barrier'

export interface CircuitOp {
  name: GateName
  /** Qiskit argument order: controls first, target last. */
  qubits: number[]
  /** Angle in radians. Present only for rx, ry, rz and cp. */
  angle?: number
  /** Classical bit index. Present only for measure. */
  clbit?: number
}

export interface Circuit {
  numQubits: number
  ops: CircuitOp[]
}

/** The typed inputs of one algorithm. */
export type AlgorithmParams =
  | { algorithm: 'superposition'; nQubits: number }
  /**
   * mask: the balanced oracle f(x) = mask . x (mod 2), from 1 to 2^(nQubits - 1) - 1.
   * Send the same mask to run the same circuit everywhere (devices, QASM, compare grid).
   * Left out: the API picks one and returns it in RunResponse.oracle.
   */
  | { algorithm: 'deutsch_jozsa'; nQubits: number; oracle: 'constant-0' | 'constant-1' | 'balanced'; truthTable?: string; mask?: number }
  | { algorithm: 'qft'; nQubits: number; inputState: string }
  /** nQubits - 1 counting qubits. The phase is k / 2^(nQubits - 1); k / 512 at 10 qubits. */
  | { algorithm: 'qpe'; nQubits: number; phaseK: number }
  | { algorithm: 'simon'; secret: string }

// ---------- GET /api/algorithms, GET /api/devices ----------

export interface AlgorithmInfo {
  id: AlgorithmId
  label: string
  minQubits: number
  maxQubits: number
}

export interface DeviceInfo {
  id: DeviceId
  numQubits: number
}

// ---------- POST /api/run ----------

/** The noise choices shared by /api/run and /api/run-circuit. */
export interface NoiseSettings {
  mode: NoiseMode
  /** Required when mode is 'device'. One device per request. */
  device?: DeviceId
  noiseType: NoiseType
  /** Uniform mode only: also add readout error (a fixed 2%, see docs/noise-contract.md). */
  readoutError: boolean
  /** Whole number from 1 to 100. */
  slider: number
  shots: number
  zne: boolean
  /** Optional, whole number >= 0: fixes the simulator's random numbers, so the same request gives the same counts. */
  seed?: number
}

/** Deutsch-Jozsa only: the oracle that was run. */
export interface OracleInfo {
  expected: 'constant' | 'balanced'
  kind: 'constant-0' | 'constant-1' | 'balanced' | 'typed'
  /** Present for the balanced (non-typed) oracle. */
  mask?: number
}

export interface RunRequest extends NoiseSettings {
  params: AlgorithmParams
}

export interface ZneData {
  factors: number[]
  scores: number[]
  raw: number
  mitigated: number
  method: 'exponential' | 'linear' | 'richardson'
  /** [noise factor, score] points. */
  curve: [number, number][]
  /** When false, the verdict must not be RECOVERED. */
  reliable: boolean
}

export interface QubitProbability {
  qubit: number
  /** Chance that the qubit reads 1. */
  ideal: number
  noisy: number
}

export interface BlochVector {
  x: number
  y: number
  z: number
}

export interface QubitBloch {
  qubit: number
  ideal: BlochVector
  noisy: BlochVector
}

export interface StateVectorRow {
  /** Basis state as a bitstring, like "0110010110". */
  state: string
  idealReal: number
  idealImag: number
  idealProbability: number
  /** The noisy side has probabilities only, no amplitudes. */
  noisyProbability: number
}

export interface StateVectorData {
  /** The most likely basis states, 8 by default. */
  rows: StateVectorRow[]
  /** State fidelity, ideal vs. noisy (0 to 1). */
  fidelity: number
  /** Purity Tr(rho^2) of the noisy state (0 to 1). */
  purity: number
  /** Number of basis states, 2^n. */
  numStates: number
  /** Probability that stays in the ideal state. */
  stayProbability: number
}

export interface RunResponse {
  circuit: Circuit
  /** Example: "Slider 40 means 2% error per gate". */
  sliderLabel: string
  shots: number
  counts: Record<string, number>
  idealScore: number
  score: number
  baseline: number
  passLine: number
  verdict: Verdict
  /** null when ZNE is off or was not needed. */
  mitigation: ZneData | null
  perQubit: QubitProbability[]
  /** Deutsch-Jozsa only; null for the other algorithms. */
  oracle: OracleInfo | null
}

// ---------- POST /api/states (Member 3) ----------
// Request: the same body as /api/run (shots and zne are not used).

/** The state before measurement, for the Bloch sphere and the state vector view. */
export interface StatesResponse {
  /** One entry per qubit. */
  bloch: QubitBloch[]
  stateVector: StateVectorData
}

// ---------- POST /api/circuit/validate ----------

export type ValidateRequest =
  | { format: 'gates'; text: string; numQubits: number }
  | { format: 'qasm'; text: string }

export interface ValidationError {
  /** 1-based line number; null if the error is not tied to one line. */
  line: number | null
  message: string
}

export type ValidateResponse =
  | { ok: true; circuit: Circuit }
  | { ok: false; errors: ValidationError[] }

// ---------- POST /api/run-circuit (docs/run-circuit.md) ----------

export type RunCircuitRequest = ValidateRequest & NoiseSettings & {
  /** The correct answer. Without it there is no verdict and no ZNE. */
  expected?: string
}

export interface CircuitScoring {
  expected: string
  /** Exact probability of the expected bitstring without noise. */
  idealScore: number
  score: number
  passLine: number
  verdict: Verdict
  mitigation: ZneData | null
}

export interface CircuitRunResponse {
  ok: true
  /** The user's circuit, without any measurements added for the run. */
  circuit: Circuit
  sliderLabel: string
  shots: number
  addedMeasurements: boolean
  /** Exact, without noise. */
  idealProbabilities: Record<string, number>
  counts: Record<string, number>
  /** Hellinger fidelity of the noisy counts and the exact ideal, 0 to 1. */
  fidelity: number
  /** The same for a noise-free sample with as many shots. */
  noiselessFidelity: number
  scoring: CircuitScoring | null
}

export type RunCircuitResponse = CircuitRunResponse | { ok: false; errors: ValidationError[] }

// ---------- POST /api/qasm ----------

export interface QasmRequest {
  params: AlgorithmParams
}

export interface QasmResponse {
  /** OpenQASM 2.0, exported before transpiling. */
  qasm: string
}
