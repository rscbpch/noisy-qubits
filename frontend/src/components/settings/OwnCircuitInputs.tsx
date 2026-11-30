// The user's own circuit: gate text or OpenQASM, and the optional expected answer.
import type { ValidationError } from '../../api/types'
import ErrorList from '../qasm/ErrorList'
import { checkExpected, type OwnCircuit } from '../qasm/ownCircuit'
import GateBox from '../qasm/GateBox'
import ImportBox from '../qasm/ImportBox'
import Field from '../ui/Field'
import Segmented from '../ui/Segmented'

const FORMATS = [
  { id: 'gates', label: 'Gate text' },
  { id: 'qasm', label: 'OpenQASM' },
] as const

interface Props {
  ownCircuit: OwnCircuit
  numQubits: number
  /** Mistakes the API found in the current text. */
  errors: ValidationError[]
  onChange: (ownCircuit: OwnCircuit) => void
}

export default function OwnCircuitInputs({ ownCircuit, numQubits, errors, onChange }: Props) {
  const expectedError = checkExpected(ownCircuit.expected)
  return (
    <>
      <div className="field">
        <Segmented label="Circuit format" options={FORMATS} value={ownCircuit.source}
          onChange={(source) => onChange({ ...ownCircuit, source })} />
      </div>
      {ownCircuit.source === 'gates' ? (
        <GateBox text={ownCircuit.gates} numQubits={numQubits} invalid={errors.length > 0}
          onChange={(gates) => onChange({ ...ownCircuit, gates })} />
      ) : (
        <ImportBox text={ownCircuit.qasm} invalid={errors.length > 0} onChange={(qasm) => onChange({ ...ownCircuit, qasm })} />
      )}
      <ErrorList id={ownCircuit.source === 'gates' ? 'gate-errors' : 'qasm-errors'} errors={errors} />
      <Field label="Expected bitstring (optional)"
        hint="One character for each measured bit, rightmost is the lowest. Needed for PASS / FAIL and ZNE.">
        <input type="text" className="mono" value={ownCircuit.expected} placeholder="for example 11"
          onChange={(e) => onChange({ ...ownCircuit, expected: e.target.value })} />
      </Field>
      {expectedError && <p className="error" role="alert">{expectedError}</p>}
    </>
  )
}
