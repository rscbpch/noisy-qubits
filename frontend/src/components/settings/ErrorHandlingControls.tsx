// ZNE switch with a prediction from our experiment. Owner: Member 5.
import { DEFAULT_READOUT_PERCENT } from '../../lib/sliderLabel'
import { expectation, passRange, rowFor, type Expectation } from '../../data/noiseTable'
import { targetLabel, type TargetId } from '../../settings'
import CheckField from '../ui/CheckField'
import type { ControlProps } from './types'
import './ErrorHandlingControls.css'

const SAYS: Record<Expectation, string> = {
  pass: 'should pass without ZNE',
  recover: 'should fail, and ZNE should recover it',
  fail: 'too noisy, even for ZNE',
}

interface Props extends ControlProps {
  /** Show what our experiment predicts. It was measured for the built-in algorithms only. */
  forecast?: boolean
}

export default function ErrorHandlingControls({ settings, onChange, forecast = true }: Props) {
  const algorithm = settings.algorithm
  const row = algorithm && rowFor(algorithm, settings.djOracle === 'balanced')
  const setting = (target: TargetId) => (target === 'uniform' ? settings.noiseType : target)
  const predictions = settings.targets.map((target) => {
    const range = row ? passRange(row, setting(target)) : null
    return { target, outcome: range ? expectation(range, settings.slider) : null }
  })

  return (
    <>
      <h3 className="setup-subtitle">Error mitigation</h3>
      <CheckField label="Zero-noise extrapolation (ZNE)" checked={settings.zne}
        onChange={(zne) => onChange({ zne })} />
      <span className="hint">
        Leave it off for the first run. It only runs when the raw test fails: the circuit is run
        again at noise x1, x2 and x3, and an exponential curve is read at noise 0. About 3 times
        the run time.
      </span>

      {forecast && algorithm && <div className="zne-forecast" aria-live="polite">
        <b>At slider {settings.slider}, our experiment says:</b>
        <ul>
          {predictions.map(({ target, outcome }) => (
            <li key={target}>
              <i className={`zne-dot zne-dot-${outcome ?? 'none'}`} />
              {targetLabel(target)}: {outcome ? SAYS[outcome] : 'not measured'}
            </li>
          ))}
        </ul>
        {settings.nQubits !== 10 && (
          <span className="hint">Measured at 10 qubits. Fewer qubits usually survive more noise.</span>
        )}
      </div>}

      {settings.readoutError && settings.targets.includes('uniform') && (
        <span className="hint zne-warn">
          ZNE cannot remove the {DEFAULT_READOUT_PERCENT}% readout error: it happens at the
          measurement, after all the gates.
        </span>
      )}
    </>
  )
}
