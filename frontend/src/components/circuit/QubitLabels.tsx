// The qubit names. They sit outside the scrolling area, so they stay in view.
import { lineY, SIZE } from './geometry'

export default function QubitLabels({ numQubits, height }: { numQubits: number; height: number }) {
  return (
    <svg className="circuit-labels" width={SIZE.labelWidth} height={height} aria-hidden="true">
      {Array.from({ length: numQubits }, (_, q) => (
        <text key={q} x={SIZE.labelWidth - 8} y={lineY(q)}>q{q}</text>
      ))}
    </svg>
  )
}
