import Field from '../ui/Field'

interface Props {
  text: string
  numQubits: number
  invalid: boolean
  onChange: (text: string) => void
}

export default function GateBox({ text, numQubits, invalid, onChange }: Props) {
  return (
    <Field
      label="Gate text box (one gate per line)"
      hint={`Gates: H X Y Z S T RX RY RZ CX CZ SWAP CP CCX. Qubits 0 to ${numQubits - 1}
        (set by the Qubits slider). Angles such as pi/4. Up to 200 lines. Lines starting with # are comments.`}
    >
      <textarea className="mono" rows={8} value={text} spellCheck={false} autoCapitalize="off"
        placeholder={'H 0\nCX 0 1\nRZ(pi/4) 1'} aria-invalid={invalid} aria-describedby="gate-errors"
        onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}
