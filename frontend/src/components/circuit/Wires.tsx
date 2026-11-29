// The horizontal qubit lines and the dashed barriers.
import { lineY, SIZE, type DiagramSize } from './geometry'

export default function Wires({ numQubits, size }: { numQubits: number; size: DiagramSize }) {
  return (
    <>
      {Array.from({ length: numQubits }, (_, q) => (
        <line key={q} className="circuit-wire" x1={0} x2={size.width} y1={lineY(q)} y2={lineY(q)} />
      ))}
      {size.barriers.flatMap((barrier, index) => {
        const column = size.columns[barrier.column]
        const x = column.x - column.width / 2
        return barrier.qubits.map((q) => (
          <line key={`${index}-${q}`} className="circuit-barrier" x1={x} x2={x}
            y1={lineY(q) - SIZE.row / 2} y2={lineY(q) + SIZE.row / 2} />
        ))
      })}
    </>
  )
}
