// What the user typed for their own circuit, and what to send to the API.
import type { NoiseSettings, RunCircuitRequest, ValidateRequest } from '../../api/types'

export interface OwnCircuit {
  gates: string
  qasm: string
  /** The box edited last. The preview, the errors and the run belong to it. */
  source: 'gates' | 'qasm'
  /** Optional correct answer. Empty means no PASS / FAIL. */
  expected: string
}

export const EMPTY_OWN_CIRCUIT: OwnCircuit = { gates: '', qasm: '', source: 'gates', expected: '' }

export function previewRequest({ gates, qasm, source }: OwnCircuit, numQubits: number): ValidateRequest | null {
  // The text is sent as typed, so the line numbers match the box.
  const text = source === 'gates' ? gates : qasm
  if (text.trim() === '') return null
  return source === 'gates' ? { format: 'gates', text, numQubits } : { format: 'qasm', text }
}

/** The API also checks the length, which depends on the circuit. */
export function checkExpected(expected: string): string | null {
  return /^[01]*$/.test(expected.trim()) ? null : 'The expected bitstring may only contain 0 and 1.'
}

export function runRequest(
  ownCircuit: OwnCircuit,
  numQubits: number,
  noise: NoiseSettings | null,
): RunCircuitRequest | null {
  const circuit = previewRequest(ownCircuit, numQubits)
  if (!circuit || !noise || checkExpected(ownCircuit.expected)) return null
  const expected = ownCircuit.expected.trim()
  return { ...circuit, ...noise, ...(expected && { expected }) }
}
