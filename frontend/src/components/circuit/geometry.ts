// Turns the column layout into pixel sizes and positions.
import type { Circuit } from '../../api/types'
import { gateLabel } from './describeOp.ts'
import { placeOps, type CircuitLayout, type PlacedGate } from './layout.ts'

export const SIZE = { row: 38, top: 8, box: 28, gap: 14, angleChar: 6, labelWidth: 40 }

/** A typed Deutsch-Jozsa oracle can need thousands of gates. */
export const MAX_COLUMNS = 300

export interface Column {
  /** Centre of the column. */
  x: number
  width: number
}

export interface DiagramSize extends CircuitLayout {
  columns: Column[]
  width: number
  height: number
  hiddenGates: number
}

/** Boxes with an angle are wider, so the angle fits. */
export function boxWidth({ op }: PlacedGate): number {
  if (op.angle === undefined) return SIZE.box
  const text = gateLabel(op).angle ?? ''
  return Math.max(SIZE.box, text.length * SIZE.angleChar + 8)
}

export const lineY = (qubit: number) => SIZE.top + qubit * SIZE.row + SIZE.row / 2

export function measureDiagram(circuit: Circuit): DiagramSize {
  const layout = placeOps(circuit)
  const columnCount = Math.min(layout.columnCount, MAX_COLUMNS)
  const gates = layout.gates.filter((g) => g.column < columnCount)

  const widths: number[] = Array.from({ length: columnCount }, () => SIZE.box)
  for (const gate of gates) widths[gate.column] = Math.max(widths[gate.column], boxWidth(gate))

  let left = 0
  const columns = widths.map((boxes) => {
    const width = boxes + SIZE.gap
    const column = { x: left + width / 2, width }
    left += width
    return column
  })

  return {
    gates,
    barriers: layout.barriers.filter((b) => b.column > 0 && b.column < columnCount),
    columnCount,
    columns,
    width: left + SIZE.gap,
    height: circuit.numQubits * SIZE.row + SIZE.top * 2,
    hiddenGates: layout.gates.length - gates.length,
  }
}
