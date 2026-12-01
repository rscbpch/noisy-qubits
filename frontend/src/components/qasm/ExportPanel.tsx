// The generated QASM of the chosen algorithm, with Copy and Download.
import { useState } from 'react'
import type { AlgorithmParams } from '../../api/types'
import { useQasmExport } from '../../hooks/useQasmExport'
import { downloadText } from '../../lib/files'
import Button from '../ui/Button'
import ErrorNote from '../ui/ErrorNote'
import Loading from '../ui/Loading'
import './qasm.css'

export default function ExportPanel({ params }: { params: AlgorithmParams | null }) {
  const { loading, response, failure } = useQasmExport(params)
  // Remembers which text was copied, so the note goes away when the text changes.
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null)

  // Only offer text that matches the current inputs.
  const text = params && !loading && response ? response.qasm : null

  async function copy(qasm: string) {
    try {
      await navigator.clipboard.writeText(qasm)
      setCopied({ text: qasm, ok: true })
    } catch {
      setCopied({ text: qasm, ok: false })
    }
  }

  let message = 'Creating the QASM...'
  if (!params) message = 'Fix the inputs on the left to see the QASM.'
  else if (failure) message = 'The QASM is not available.'

  return (
    <>
      {failure && <ErrorNote message={failure} />}
      {text === null
        ? (params && !failure ? <Loading text={message} /> : <p className="preview-message">{message}</p>)
        // Focusable, so long text can be scrolled with the keyboard.
        : <pre className="qasm-code" tabIndex={0} aria-label="Generated OpenQASM">{text}</pre>}
      <div className="qasm-actions">
        <Button disabled={text === null} onClick={() => text !== null && copy(text)}>Copy</Button>
        <Button disabled={text === null}
          onClick={() => text !== null && params && downloadText(`${params.algorithm}.qasm`, text)}>
          Download .qasm
        </Button>
        <span className="preview-message" aria-live="polite">
          {copied && copied.text === text &&
            (copied.ok ? 'Copied.' : 'Copy failed. Select the text and copy it yourself.')}
        </span>
      </div>
    </>
  )
}
