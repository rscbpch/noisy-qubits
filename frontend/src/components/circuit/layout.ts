// Decides which column each gate goes in. No drawing here (see geometry.ts).
import type { Circuit, CircuitOp } from '../../api/types'

export interface PlacedGate {
  op: CircuitOp
  column: number
  /** First and last qubit line the gate covers, including lines it only crosses. */
  top: number
  bottom: number
}

export interface PlacedBarrier {
  /** The barrier is drawn just before this column. */
  column: number
  qubits: number[]
}

export interface CircuitLayout {
  gates: PlacedGate[]
  barriers: PlacedBarrier[]
  columnCount: number
}

/**
 * Each gate goes in the earliest column where every line it covers is free.
 * "Free" only counts columns after the last gate on that line, so gates are
 * never drawn out of order.
 */
export function placeOps({ numQubits, ops }: Circuit): CircuitLayout {
  const nextFree: number[] = Array.from({ length: numQubits }, () => 0)
  const gates: PlacedGate[] = []
  const barriers: PlacedBarrier[] = []
  let columnCount = 0

  for (const op of ops) {
    if (op.name === 'barrier') {
      // Takes no column: it only makes its qubits start again at the same place.
      const column = Math.max(0, ...op.qubits.map((q) => nextFree[q]))
      for (const q of op.qubits) nextFree[q] = column
      barriers.push({ column, qubits: op.qubits })
      continue
    }
    const top = Math.min(...op.qubits)
    const bottom = Math.max(...op.qubits)
    const column = Math.max(...nextFree.slice(top, bottom + 1))
    nextFree.fill(column + 1, top, bottom + 1)
    gates.push({ op, column, top, bottom })
    columnCount = Math.max(columnCount, column + 1)
  }

  return { gates, barriers, columnCount }
}
