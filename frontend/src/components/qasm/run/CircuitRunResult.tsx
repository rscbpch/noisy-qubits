// The result of running the user's own circuit (docs/run-circuit.md).
import type { CircuitRunResponse } from '../../../api/types'
import { topOutcomes } from '../../../lib/distribution'
import { percent } from '../../../lib/format'
import StatTiles, { type Stat } from '../../ui/StatTiles'
import StatusPill from '../../ui/StatusPill'
import DistributionTable from './DistributionTable'

/** As min_count in mitigation/zne.py: fewer shots than this is mostly chance. */
const MIN_PASS_SHOTS = 10

export default function CircuitRunResult({ result }: { result: CircuitRunResponse }) {
  const { scoring, shots } = result
  const rows = topOutcomes(result.idealProbabilities, result.counts, shots, { keep: scoring?.expected })

  const stats: Stat[] = [
    { label: 'Distribution fidelity (1 = same as ideal)', value: result.fidelity.toFixed(3) },
    { label: `Fidelity without noise, at ${shots} shots`, value: result.noiselessFidelity.toFixed(3) },
  ]
  if (scoring) {
    stats.push(
      { label: 'Success rate (expected bitstring)', value: percent(scoring.score) },
      { label: 'Ideal success rate', value: percent(scoring.idealScore) },
      { label: 'Pass line (50% of ideal)', value: `≥ ${percent(scoring.passLine)}` },
    )
  }

  return (
    <div className="run-results">
      {scoring ? (
        <div className="run-verdict">
          <StatusPill verdict={scoring.verdict} />
          <span>
            {result.sliderLabel}.
            {scoring.mitigation && ` ZNE estimate: ${percent(scoring.mitigation.mitigated)}`}
            {scoring.mitigation && (scoring.mitigation.reliable ? '.' : ' (not reliable, so it does not count).')}
          </span>
        </div>
      ) : (
        <p className="preview-message">
          {result.sliderLabel}. No PASS or FAIL: add an expected bitstring to get one.
        </p>
      )}
      {scoring && scoring.passLine * shots < MIN_PASS_SHOTS && (
        <p className="run-warning" role="alert">
          Do not trust this verdict: the pass line is under {MIN_PASS_SHOTS} of the {shots} shots, so
          chance alone can decide it. Use an expected bitstring that is more likely without noise.
        </p>
      )}
      <StatTiles stats={stats} />
      <p className="preview-message">
        Distribution fidelity compares measurement results, not phases. Compare it with the value
        without noise: with few shots, even a perfect run can score below 1.
      </p>
      <DistributionTable rows={rows} expected={scoring?.expected} />
      <p className="preview-message">
        The largest outcomes. The rightmost character is the lowest bit.
        {result.addedMeasurements && ' Your circuit had no measurements, so every qubit was measured.'}
      </p>
    </div>
  )
}
