// Shown before the first run: one card per algorithm, so a new visitor can see
// what each one tests before picking it. Clicking a card picks it on the left.
import type { AlgorithmId } from '../../api/types'
import { ALGORITHM_DESCRIPTIONS, ALGORITHMS } from '../../data/algorithms'
import { passRange } from '../../data/noiseTable'
import Panel from '../ui/Panel'
import './AlgorithmChooser.css'

/** What is scored and the classical baseline (plan, Section 4). */
const SCORING: Record<AlgorithmId, { score: string; baseline: string }> = {
  superposition: { score: 'Closeness of the outcomes to uniform', baseline: 'Classical random' },
  deutsch_jozsa: { score: 'Chance of the correct answer', baseline: '1/2' },
  qft: { score: 'Chance of getting the input back', baseline: '1/1024' },
  qpe: { score: 'Chance of the correct phase bits', baseline: '1/512' },
  simon: { score: 'Share of outputs with y·s = 0', baseline: '1/2 (pass line 75%)' },
}

interface Props {
  selected: AlgorithmId | null
  onPick: (algorithm: AlgorithmId) => void
  /** Switches the left panel to "My own circuit". */
  onPickOwnCircuit: () => void
}

export default function AlgorithmChooser({ selected, onPick, onPickOwnCircuit }: Props) {
  return (
    <Panel id="algorithms" title="Pick an algorithm to test"
      description="Each one is scored differently. The bar shows how much uniform depolarizing noise it survived in our experiment (10 qubits).">
      <div className="chooser">
        {ALGORITHMS.map(({ id, label }) => {
          const range = passRange(id, 'depolarizing')
          const { score, baseline } = SCORING[id]
          return (
            <button key={id} type="button" className="chooser-card" aria-pressed={selected === id}
              onClick={() => onPick(id)}>
              <span className="chooser-name">{label}</span>
              <span className="chooser-text">{ALGORITHM_DESCRIPTIONS[id]}</span>
              <dl className="chooser-facts">
                <dt>Score</dt><dd>{score}</dd>
                <dt>Baseline</dt><dd>{baseline}</dd>
              </dl>
              {range && (
                <span className="chooser-survives">
                  <span className="chooser-track" aria-hidden="true">
                    <i className="chooser-zne" style={{ width: `${range.withZne}%` }} />
                    <i className="chooser-raw" style={{ width: `${range.without}%` }} />
                  </span>
                  <span className="chooser-note">
                    {range.without === 100
                      ? 'Passed at every noise level'
                      : `Passes up to ${range.without}, up to ${range.withZne} with ZNE`}
                  </span>
                </span>
              )}
              <span className="chooser-pick">{selected === id ? 'Selected' : 'Pick this one'}</span>
            </button>
          )
        })}
        <button type="button" className="chooser-card chooser-own" onClick={onPickOwnCircuit}>
          <span className="chooser-name">Your own circuit</span>
          <span className="chooser-text">
            Type gates one per line, such as H 0 and CX 0 1, or paste or upload OpenQASM 2.0.
          </span>
          <dl className="chooser-facts">
            <dt>Score</dt><dd>Fidelity against the ideal distribution</dd>
            <dt>Verdict</dt><dd>PASS or FAIL if you give the expected bitstring</dd>
          </dl>
          <span className="chooser-pick">Build my own</span>
        </button>
      </div>
    </Panel>
  )
}
