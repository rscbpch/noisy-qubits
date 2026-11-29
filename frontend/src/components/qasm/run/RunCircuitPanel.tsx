// Expected bitstring, the Run button and the result.
import type { NoiseSettings, RunCircuitResponse } from '../../../api/types'
import { targetLabel } from '../../../settings'
import Button from '../../ui/Button'
import Field from '../../ui/Field'
import ErrorList from '../ErrorList'
import { checkExpected } from '../ownCircuit'
import CircuitRunResult from './CircuitRunResult'
import './RunCircuit.css'

export interface CircuitRunState {
  result: RunCircuitResponse | null
  error: string | null
  running: boolean
  run: () => void
}

interface Props {
  expected: string
  onExpectedChange: (expected: string) => void
  /** From the left panel, or null while the shots are invalid. */
  noise: NoiseSettings | null
  /** True once the preview shows that the latest text is valid. */
  circuitReady: boolean
  state: CircuitRunState
}

function describe(noise: NoiseSettings): string {
  const target = targetLabel(noise.device ?? 'uniform')
  return `${target}, slider ${noise.slider}, ${noise.shots} shots, ZNE ${noise.zne ? 'on' : 'off'}`
}

export default function RunCircuitPanel({ expected, onExpectedChange, noise, circuitReady, state }: Props) {
  const expectedError = checkExpected(expected)
  const { result, error, running, run } = state

  return (
    <>
      <Field label="Expected bitstring (optional)"
        hint="One character for each measured bit, rightmost is the lowest. Needed for PASS / FAIL and ZNE.">
        <input type="text" className="mono" value={expected} placeholder="for example 11"
          onChange={(e) => onExpectedChange(e.target.value)} />
      </Field>
      {expectedError && <p className="error" role="alert">{expectedError}</p>}
      <p className="preview-message">
        {noise ? `Uses the noise settings on the left: ${describe(noise)}.` : 'Fix the shots on the left first.'}
      </p>
      <Button disabled={running || !circuitReady || !noise || !!expectedError} onClick={run}>
        {running ? 'Running...' : 'Run my circuit'}
      </Button>
      <div aria-live="polite">
        {error && <p className="error" role="alert">{error}</p>}
        {result && !result.ok && <ErrorList id="run-errors" errors={result.errors} />}
        {result?.ok && <CircuitRunResult result={result} />}
      </div>
    </>
  )
}
