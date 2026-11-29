// The text of a gate: what is written in its box and in its hover tooltip.
import type { CircuitOp } from '../../api/types'
import { formatAngle } from '../../lib/formatAngle.ts'

/** The text inside the gate's box. Gates drawn only as symbols never use it. */
export function gateLabel(op: CircuitOp): { name: string; angle?: string } {
  const name = op.name === 'cp' ? 'P' : op.name.toUpperCase()
  return op.angle === undefined ? { name } : { name, angle: formatAngle(op.angle) }
}

const CONTROLLED = new Set(['cx', 'cz', 'cp', 'ccx', 'mcx'])

export function describeOp(op: CircuitOp): string {
  const wires = op.qubits.map((q) => `q${q}`)
  if (op.name === 'measure') return `Measure ${wires[0]}`

  const name = op.name.toUpperCase() + (op.angle === undefined ? '' : `(${formatAngle(op.angle)})`)
  if (op.name === 'swap') return `${name}: ${wires.join(' and ')}`
  if (!CONTROLLED.has(op.name)) return `${name} on ${wires.join(', ')}`

  // Controls come first and the target last.
  const controls = wires.slice(0, -1)
  const word = controls.length === 1 ? 'control' : 'controls'
  return `${name}: ${word} ${controls.join(', ')}; target ${wires.at(-1)}`
}
