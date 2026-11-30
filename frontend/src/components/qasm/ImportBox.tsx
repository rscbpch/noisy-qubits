// Paste OpenQASM or upload a .qasm file.
import { useRef, useState, type ChangeEvent } from 'react'
import { readQasmFile } from '../../lib/files'
import Button from '../ui/Button'
import Field from '../ui/Field'
import './qasm.css'

interface Props {
  text: string
  invalid: boolean
  onChange: (text: string) => void
}

export default function ImportBox({ text, invalid, onChange }: Props) {
  const picker = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // so the same file can be chosen again
    if (!file) return
    try {
      onChange(await readQasmFile(file))
      setFileError(null)
    } catch (reason) {
      setFileError((reason as Error).message)
    }
  }

  return (
    <>
      <Field label="OpenQASM 2.0"
        hint="Up to 10 qubits, 200 gate lines and 100 KB. Same gates as the gate box, in lower case, plus measure at the end.">
        <textarea className="mono" rows={8} value={text} spellCheck={false} autoCapitalize="off"
          placeholder={'OPENQASM 2.0;\ninclude "qelib1.inc";\nqreg q[2];\nh q[0];\ncx q[0],q[1];'}
          aria-invalid={invalid} aria-describedby="qasm-errors"
          onChange={(e) => {
            setFileError(null)
            onChange(e.target.value)
          }} />
      </Field>
      <div className="qasm-actions">
        <Button onClick={() => picker.current?.click()}>Upload .qasm</Button>
        <input ref={picker} type="file" accept=".qasm" hidden onChange={upload} />
      </div>
      {fileError && <p className="error" role="alert">{fileError}</p>}
    </>
  )
}
