// The preview and the result of the user's own circuit (docs/run-circuit.md).
import type { NoiseSettings, RunCircuitResponse, ValidateResponse } from '../../api/types'
import type { RequestState } from '../../hooks/useDebouncedRequest'
import { targetLabel } from '../../settings'
import ErrorList from '../qasm/ErrorList'
import CircuitPreview from '../qasm/CircuitPreview'
import CircuitRunResult from '../qasm/run/CircuitRunResult'
import '../qasm/run/RunCircuit.css'
import ErrorNote from '../ui/ErrorNote'
import Loading from '../ui/Loading'
import Panel from '../ui/Panel'
import './Report.css'

export interface CircuitRunState {
  result: RunCircuitResponse | null
  error: string | null
  running: boolean
  run: () => void
}

interface Props {
  preview: RequestState<ValidateResponse>
  /** From the noise settings, or null while the shots are invalid. */
  noise: NoiseSettings | null
  state: CircuitRunState
}

function describe(noise: NoiseSettings): string {
  const target = targetLabel(noise.device ?? 'uniform')
  return `${target}, noise level ${noise.slider}, ${noise.shots} shots, ZNE ${noise.zne ? 'on' : 'off'}.`
}

export default function OwnCircuitReport({ preview, noise, state }: Props) {
  const { result, error, running } = state


  return (
    <div className="report">
      <Panel id="own-preview" title="Your circuit" description="Drawn as you type, so you can check it before running.">
        {preview.failure && <ErrorNote message={preview.failure} />}
        <CircuitPreview {...preview} />
      </Panel>

      <Panel id="own-result" title="Result" description={noise ? describe(noise) : 'Fix the shots on the left first.'}>
        <div aria-live="polite">
          {error && <ErrorNote message={error} />}
          {result && !result.ok && <ErrorList id="run-errors" errors={result.errors} />}
          {result?.ok
            ? <CircuitRunResult result={result} />
            : running
              ? <Loading text="Running your circuit..." slowHint />
              : !error && <p className="preview-message">Press Run my circuit to simulate it with the noise on the left.</p>}
        </div>
      </Panel>
    </div>
  )
}
