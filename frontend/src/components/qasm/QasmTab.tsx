// "QASM & import" tab (Member 2). Left: the QASM of the chosen algorithm.
// Right: the user's own circuit. Move the blocks below to change the layout.
import { useGatePreview } from '../../hooks/useGatePreview'
import Placeholder from '../ui/Placeholder'
import Section from '../ui/Section'
import CircuitPreview from './CircuitPreview'
import ErrorList from './ErrorList'
import GateBox from './GateBox'
import './QasmTab.css'

export interface GateBoxState {
  text: string
  numQubits: number
  onChange: (text: string) => void
}

export default function QasmTab({ text, numQubits, onChange }: GateBoxState) {
  const preview = useGatePreview(text, numQubits)
  const errors = preview.response && !preview.response.ok ? preview.response.errors : []

  return (
    <div className="qasm-columns">
      <Section title="Circuit (generated QASM)">
        <Placeholder title="QASM export" owner="Member 2, next step" />
      </Section>

      <div>
        <Section title="Your own circuit">
          <GateBox text={text} numQubits={numQubits} invalid={errors.length > 0} onChange={onChange} />
          <ErrorList id="gate-errors" errors={errors} />
          {preview.failure && <p className="error" role="alert">{preview.failure}</p>}
        </Section>
        <Section title="Preview">
          <CircuitPreview {...preview} />
        </Section>
        <Section title="Or paste OpenQASM">
          <Placeholder title="QASM import" owner="Member 2, next step" />
        </Section>
      </div>
    </div>
  )
}
