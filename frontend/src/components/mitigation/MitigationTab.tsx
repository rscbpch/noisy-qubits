// "Error mitigation (ZNE)" tab. Owner: Member 5.
// Reads the "mitigation" field of the /api/run result (ZneData in api/types.ts)
// and the offline experiment table (data/noiseTable.ts).
import type { RunRequest, RunResponse } from '../../api/types'
import { algorithmLabel } from '../../data/algorithms'
import { passRange, rowFor, type NoiseSetting, type TableRow } from '../../data/noiseTable'
import { percent } from '../../lib/format'
import { targetLabel } from '../../settings'
import Legend from '../ui/Legend'
import Loading from '../ui/Loading'
import Section from '../ui/Section'
import StatTiles from '../ui/StatTiles'
import StatusPill from '../ui/StatusPill'
import BeforeAfterBars from './BeforeAfterBars'
import ZneChart from './ZneChart'
import './MitigationTab.css'

interface Props {
  request: RunRequest | null
  result: RunResponse | null
  running: boolean
}

/** Why there is no ZNE data for this run, in one sentence. */
function noZneReason(request: RunRequest | null, result: RunResponse | null, running: boolean): string {
  if (running) return 'Running the test...'
  if (!request) return 'Fix the inputs on the left, then run a test.'
  if (!result) return 'Run a test first. ZNE is applied only when the raw test fails.'
  if (result.verdict === 'PASS') return 'The raw test passed, so ZNE was not needed.'
  if (!request.zne) return 'The raw test failed. Turn on ZNE in the left panel and run again at the same noise.'
  return 'No ZNE data came back for this run.'
}

function tableRow(request: RunRequest): TableRow {
  const p = request.params
  return rowFor(p.algorithm, p.algorithm === 'deutsch_jozsa' && p.oracle === 'balanced' && !p.truthTable)
}

export default function MitigationTab({ request, result, running }: Props) {
  const zne = result?.mitigation ?? null

  return (
    <>
      <div className="mit-banner" aria-live="polite">
        <StatusPill verdict={zne && result ? result.verdict : null} />
        <div>
          {zne && result
            ? verdictText(result.verdict, zne.reliable, result.passLine, zne.raw, zne.mitigated)
            : running && !result
              ? <Loading text="Running the test..." />
              : noZneReason(request, result, running)}
        </div>
      </div>

      {zne && result && (
        <>
          <StatTiles stats={[
            { label: 'Raw success rate (x1)', value: percent(zne.raw) },
            { label: 'Mitigated (ZNE estimate)', value: percent(zne.mitigated) },
            { label: 'Score gain', value: `${zne.mitigated >= zne.raw ? '+' : ''}${((zne.mitigated - zne.raw) * 100).toFixed(1)} points` },
            { label: 'Pass line', value: `≥ ${percent(result.passLine)}` },
          ]} />

          {!zne.reliable && (
            <p className="mit-warning" role="note">
              <b>Not trusted.</b> At noise x{Math.max(...zne.factors)} fewer than 10 shots were correct, so the
              curve is fitted mostly to shot noise. The result counts as FAIL, whatever the estimate says.
            </p>
          )}

          <Section title="Before and after">
            <BeforeAfterBars raw={zne.raw} mitigated={zne.mitigated} reliable={zne.reliable}
              passLine={result.passLine} baseline={result.baseline} />
            <Legend items={[
              { label: 'Pass line', color: 'var(--ink)' },
              ...(result.baseline > 0 ? [{ label: 'Classical baseline', color: 'var(--ideal)' }] : []),
            ]} />
          </Section>

          <Section title="How ZNE got there">
            <Legend items={[
              { label: 'Measured at higher noise', color: 'var(--noisy)' },
              { label: `${capitalize(zne.method)} fit`, color: 'var(--accent-line)' },
              { label: 'Estimate at noise 0', color: zne.reliable ? 'var(--recovered)' : 'var(--muted)' },
            ]} />
            <ZneChart zne={zne} passLine={result.passLine} baseline={result.baseline} />
            <p className="mit-note">
              The circuit is run three times. At x3 every gate G is replaced by G, G⁻¹, G; at x2 only
              half of the gates are, spread evenly: the answer stays the same, but the noise grows. A curve through the three
              scores is read at noise 0. Readout error happens after the gates, so ZNE cannot remove it.
            </p>
          </Section>
        </>
      )}

      {request && <GainSection request={request} />}
    </>
  )
}

function verdictText(verdict: RunResponse['verdict'], reliable: boolean, passLine: number, raw: number, mitigated: number) {
  const line = percent(passLine)
  if (verdict === 'RECOVERED') return `Failed at first (${percent(raw)}), recovered by ZNE to ${percent(mitigated)}. Pass line: ${line}.`
  if (!reliable) return `Failed at ${percent(raw)}. The ZNE estimate is not trusted, so the run counts as FAIL.`
  return `Failed at ${percent(raw)}. ZNE reached ${percent(mitigated)}, still below the pass line (${line}).`
}

/** Mitigation gain: the highest passing slider without and with ZNE, from the experiment. */
function GainSection({ request }: { request: RunRequest }) {
  const setting: NoiseSetting = request.mode === 'device' && request.device ? request.device : request.noiseType
  const range = passRange(tableRow(request), setting)
  const where = request.mode === 'device' && request.device ? targetLabel(request.device) : `uniform ${setting.replace('_', '-')} noise`

  return (
    <Section title="Mitigation gain (from our experiment)">
      {range ? (
        <>
          <div className="gain">
            <div className="gain-track">
              <div className="gain-zne" style={{ width: `${range.withZne}%` }} />
              <div className="gain-raw" style={{ width: `${range.without}%` }} />
              <i className="gain-you" style={{ left: `${request.slider}%` }} title={`Your slider: ${request.slider}`} />
            </div>
            <div className="gain-scale"><span>1</span><span>slider</span><span>100</span></div>
          </div>
          <p className="mit-note">
            {algorithmLabel(request.params.algorithm)} on {where} passes up to slider <b>{range.without}</b> on its
            own and up to <b>{range.withZne}</b> with ZNE: a gain of <b>+{range.withZne - range.without}</b>.
            {range.without === 100 && ' It never failed in our test, so ZNE had nothing to fix.'}
            {tableRow(request) === 'deutsch_jozsa_balanced' &&
              ' (A balanced oracle cannot fail: noise makes the all-zeros answer rarer, which looks like "balanced".)'}
            {request.readoutError && ' Measured without extra readout error.'}
            {' '}10 qubits, 1024 shots, one fixed input, so treat it as ± a few points.
          </p>
          <Legend items={[
            { label: 'Passes on its own', color: 'var(--pass)' },
            { label: 'Passes only with ZNE', color: 'var(--recovered)' },
            { label: 'Fails even with ZNE', color: 'var(--fail-bg)' },
            { label: 'Your slider', color: 'var(--ink)' },
          ]} />
        </>
      ) : (
        <p className="mit-note">Not measured for this setting yet.</p>
      )}
    </Section>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
