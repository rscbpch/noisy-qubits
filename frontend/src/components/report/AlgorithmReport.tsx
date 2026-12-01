// Every result of one built-in algorithm run, on one page. The run is picked at
// the top, so earlier runs can be opened again. Move the panels below to change
// their order, and keep SECTIONS in the same order.
import type { AlgorithmId } from '../../api/types'
import type { RunRecord } from '../../hooks/useRunHistory'
import { targetLabel } from '../../settings'
import AboutPanel from '../about/AboutPanel'
import BlochTab from '../bloch/BlochTab'
import DeviceComparison, { type Bar } from '../devices/DeviceComparison'
import MitigationTab from '../mitigation/MitigationTab'
import ExportPanel from '../qasm/ExportPanel'
import CircuitBox from '../results/CircuitBox'
import OutcomesSection from '../results/OutcomesSection'
import QubitGraphSection from '../results/QubitGraphSection'
import ResultBanner from '../results/ResultBanner'
import ScoreTiles from '../results/ScoreTiles'
import StateVectorTab from '../statevector/StateVectorTab'
import Collapsible from '../ui/Collapsible'
import ErrorNote from '../ui/ErrorNote'
import Loading from '../ui/Loading'
import Panel from '../ui/Panel'
import SectionNav from '../ui/SectionNav'
import AlgorithmChooser from './AlgorithmChooser'
import GettingStarted from './GettingStarted'
import RunPicker from './RunPicker'
import VerdictGuide from './VerdictGuide'
import './Report.css'

const SECTIONS = [
  { id: 'result', label: 'Result' },
  { id: 'circuit', label: 'Circuit' },
  { id: 'outcomes', label: 'Outcomes' },
  { id: 'state', label: 'Quantum state' },
  { id: 'noise', label: 'Noise & mitigation' },
  { id: 'about', label: 'About' },
  // Below the results, because it covers every algorithm (plan, Section 11.2).
  { id: 'compare', label: 'Compare all algorithms' },
] as const

interface Props {
  runs: RunRecord[]
  /** The run being shown, or null before the first run. */
  run: RunRecord | null
  onSelect: (id: number) => void
  /** True when the settings on the left no longer match the run shown. */
  stale: boolean
  /** The algorithm on the left, explained before the first run (null: none picked yet). */
  algorithm: AlgorithmId | null
  /** Picks an algorithm on the left, from the cards shown before the first run. */
  onPickAlgorithm: (algorithm: AlgorithmId) => void
  onPickOwnCircuit: () => void
}

/** The Devices chart: one bar for each device the run used. */
function deviceBars(run: RunRecord): Bar[] {
  return run.targets.map(({ target, result, error }) => ({
    id: target,
    label: targetLabel(target),
    score: result?.score ?? null,
    status: result?.verdict,
    error: error ?? undefined,
  }))
}

export default function AlgorithmReport({ runs, run, onSelect, stale, algorithm, onPickAlgorithm, onPickOwnCircuit }: Props) {
  if (!run) {
    return (
      <div className="report">
        <GettingStarted />
        <AlgorithmChooser selected={algorithm} onPick={onPickAlgorithm} onPickOwnCircuit={onPickOwnCircuit} />
        <VerdictGuide />
        {algorithm && <About algorithm={algorithm} />}
      </div>
    )
  }

  const { request, result, error } = run.targets[0]
  const mainRunning = run.running && !result && !error
  // Pass line and baseline depend on the algorithm only, so any result will do.
  const reference = run.targets.find((t) => t.result)?.result ?? null

  return (
    <>
      <div className="report-bar">
        <RunPicker runs={runs} selected={run} onSelect={onSelect} stale={stale} />
        <SectionNav sections={SECTIONS} />
      </div>
      <div className="report">
        <Panel id="result" title="Result">
          <ResultBanner run={result ? { request, result } : null} running={mainRunning} />
          {error && <ErrorNote message={error} />}
          <ScoreTiles result={result} />
        </Panel>

        <Panel id="circuit" title="Circuit" description="The circuit that was simulated, gate by gate.">
          <CircuitBox circuit={result?.circuit ?? null} running={mainRunning} />
          <Collapsible title="OpenQASM code" note="copy or download" defaultOpen={false}>
            <ExportPanel params={request.params} />
          </Collapsible>
        </Panel>

        <Panel id="outcomes" title="Measurement outcomes"
          description="What the qubits read at the end, over all shots.">
          <div className="panel-columns">
            <OutcomesSection result={result} running={mainRunning} />
            <QubitGraphSection result={result} running={mainRunning} />
          </div>
        </Panel>

        <Panel id="state" title="Quantum state"
          description="The state just before measurement, ideal against noisy.">
          <div className="panel-columns">
            <BlochTab states={run.states} />
            <StateVectorTab states={run.states} />
          </div>
        </Panel>

        <Panel id="noise" title="Noise and error mitigation"
          description="How much noise each device adds to this run, and whether ZNE could undo it.">
          <div className="panel-columns noise-columns">
            <section className="noise-col" aria-labelledby="noise-devices-title">
              <h3 id="noise-devices-title" className="noise-col-title">Noise on each device</h3>
              <p className="noise-col-sub">Same algorithm and noise slider, run on every device picked.</p>
              {run.running && <Loading text="Running on each device..." />}
              <DeviceComparison compact bars={deviceBars(run)} passLine={reference?.passLine}
                baseline={reference?.baseline} loading={run.running}
                subtitle={run.targets.length === 1
                  ? 'Only one device was picked. Pick up to 3 under Run on to compare them.'
                  : ''} />
            </section>
            <section className="noise-col" aria-labelledby="noise-zne-title">
              <h3 id="noise-zne-title" className="noise-col-title">Error mitigation (ZNE)</h3>
              <p className="noise-col-sub">Zero-noise extrapolation runs only when the raw test fails.</p>
              <MitigationTab request={request} result={result} running={mainRunning} />
            </section>
          </div>
        </Panel>

        <About algorithm={request.params.algorithm} />
      </div>
    </>
  )
}

function About({ algorithm }: { algorithm: AlgorithmId }) {
  return (
    <Panel id="about" title="How it works"
      description="What the algorithm does, how noise hurts it, and how PASS and FAIL are decided.">
      <AboutPanel algorithm={algorithm} />
    </Panel>
  )
}
