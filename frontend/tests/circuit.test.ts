// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Circuit, CircuitOp } from '../src/api/types.ts'
import { describeOp, gateLabel } from '../src/components/circuit/describeOp.ts'
import { measureDiagram, MAX_COLUMNS, SIZE } from '../src/components/circuit/geometry.ts'
import { placeOps } from '../src/components/circuit/layout.ts'
import { formatAngle } from '../src/lib/formatAngle.ts'

const op = (name: CircuitOp['name'], ...qubits: number[]): CircuitOp => ({ name, qubits })
const circuit = (numQubits: number, ...ops: CircuitOp[]): Circuit => ({ numQubits, ops })
const columns = (c: Circuit) => placeOps(c).gates.map((g) => g.column)

test('gates on different qubits share a column', () => {
  assert.deepEqual(columns(circuit(3, op('h', 0), op('h', 1), op('h', 2))), [0, 0, 0])
})

test('gates on one qubit follow each other', () => {
  assert.deepEqual(columns(circuit(1, op('h', 0), op('x', 0), op('h', 0))), [0, 1, 2])
})

test('a two-qubit gate blocks the lines it crosses', () => {
  const placed = placeOps(circuit(3, op('cx', 0, 2), op('h', 1)))
  assert.deepEqual(placed.gates.map((g) => g.column), [0, 1])
  assert.deepEqual([placed.gates[0].top, placed.gates[0].bottom], [0, 2])
})

test('the order of the qubits does not change the span', () => {
  const [gate] = placeOps(circuit(4, op('cp', 3, 1))).gates
  assert.deepEqual([gate.top, gate.bottom], [1, 3])
})

test('a later gate never moves before an earlier one on the same line', () => {
  // Column 0 of qubit 1 is empty, but cx waits for qubit 0 and h(1) comes after cx.
  assert.deepEqual(columns(circuit(2, op('h', 0), op('cx', 0, 1), op('h', 1))), [0, 1, 2])
})

test('a barrier lines up its qubits without using a column', () => {
  const placed = placeOps(circuit(2, op('h', 0), op('barrier', 0, 1), op('h', 1)))
  assert.deepEqual(placed.gates.map((g) => g.column), [0, 1])
  assert.deepEqual(placed.barriers, [{ column: 1, qubits: [0, 1] }])
  assert.equal(placed.columnCount, 2)
})

test('an empty circuit has no columns', () => {
  assert.equal(placeOps(circuit(2)).columnCount, 0)
})

test('angles are written as fractions of pi', () => {
  assert.equal(formatAngle(0), '0')
  assert.equal(formatAngle(Math.PI), 'π')
  assert.equal(formatAngle(-Math.PI / 2), '-π/2')
  assert.equal(formatAngle((3 * Math.PI) / 4), '3π/4')
  assert.equal(formatAngle(-Math.PI / 512), '-π/512')
  assert.equal(formatAngle(1.234), '1.23')
})

test('labels and tooltips', () => {
  assert.deepEqual(gateLabel(op('h', 0)), { name: 'H' })
  assert.deepEqual(gateLabel({ name: 'cp', qubits: [1, 0], angle: Math.PI / 2 }), { name: 'P', angle: 'π/2' })
  assert.equal(describeOp(op('h', 3)), 'H on q3')
  assert.equal(describeOp({ name: 'cp', qubits: [1, 0], angle: Math.PI / 2 }), 'CP(π/2): control q1; target q0')
  assert.equal(describeOp(op('ccx', 2, 1, 0)), 'CCX: controls q2, q1; target q0')
  assert.equal(describeOp(op('mcx', 0, 1, 2, 3)), 'MCX: controls q0, q1, q2; target q3')
  assert.equal(describeOp(op('swap', 0, 9)), 'SWAP: q0 and q9')
  assert.equal(describeOp(op('measure', 4)), 'Measure q4')
})

test('columns widen to fit a long angle', () => {
  const size = measureDiagram(circuit(2, op('h', 0), { name: 'cp', qubits: [0, 1], angle: -Math.PI / 512 }))
  assert.equal(size.columns[0].width, SIZE.box + SIZE.gap)
  assert.ok(size.columns[1].width > size.columns[0].width)
  assert.equal(size.columns[1].x, size.columns[0].x + (size.columns[0].width + size.columns[1].width) / 2)
  assert.equal(size.height, 2 * SIZE.row + 2 * SIZE.top)
})

test('very long circuits are cut off and the rest is counted', () => {
  const ops = Array.from({ length: MAX_COLUMNS + 25 }, () => op('x', 0))
  const size = measureDiagram(circuit(1, ...ops))
  assert.equal(size.gates.length, MAX_COLUMNS)
  assert.equal(size.hiddenGates, 25)
})
