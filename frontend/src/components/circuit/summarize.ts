import type { Circuit } from '../../api/types'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** "10 qubits, 25 gates". Barriers and measurements are not counted. */
export function summarize({ numQubits, ops }: Circuit): string {
  const gates = ops.filter((op) => op.name !== 'barrier' && op.name !== 'measure').length
  return `${plural(numQubits, 'qubit')}, ${plural(gates, 'gate')}`
}
