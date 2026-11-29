// Draws a circuit from its gate list. Used by the results tab now, and later by
// the gate text box and QASM preview.
import { useMemo } from 'react'
import type { Circuit } from '../../api/types'
import GateShape from './GateShape'
import { measureDiagram } from './geometry'
import QubitLabels from './QubitLabels'
import Wires from './Wires'
import './CircuitDiagram.css'

export default function CircuitDiagram({ circuit, label }: { circuit: Circuit; label: string }) {
  const size = useMemo(() => measureDiagram(circuit), [circuit])

  return (
    <>
      <div className="circuit">
        <QubitLabels numQubits={circuit.numQubits} height={size.height} />
        {/* Focusable, so a wide circuit can be scrolled with the keyboard. */}
        <div className="circuit-scroll" tabIndex={0}>
          <svg width={size.width} height={size.height} role="img" aria-label={label}>
            <Wires numQubits={circuit.numQubits} size={size} />
            {size.gates.map((gate, index) => (
              <GateShape key={index} gate={gate} x={size.columns[gate.column].x} />
            ))}
          </svg>
        </div>
      </div>
      {size.hiddenGates > 0 && (
        <p className="circuit-note">
          This circuit is too long to draw in full: {size.hiddenGates} more gates are not shown.
        </p>
      )}
    </>
  )
}
