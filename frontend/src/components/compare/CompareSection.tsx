// "Compare all algorithms" (Member 3): the grid, its progress bar and the reset.
// It sits below the results because it covers every algorithm (plan, Section 11.2).
// A row is added with its own button, not with Run test: the grid searches every
// slider value itself, so the slider on the left does not change it.
import { useRef, useState } from 'react'
import type { AlgorithmId, RunRequest } from '../../api/types'
import { algorithmLabel } from '../../data/algorithms'
import type { TargetId } from '../../settings'
import Button from '../ui/Button'
import ErrorNote from '../ui/ErrorNote'
import Legend from '../ui/Legend'
import { Spinner } from '../ui/Loading'
import Panel from '../ui/Panel'
import CompareGrid from './CompareGrid'
import { computeRow, putRow, SEARCHES_PER_ROW, setupKey, type CompareRow } from './compareData'
import './CompareSection.css'

interface Props {
  /** The built-in algorithm set up on the left, or null while an input is invalid or own circuit is chosen. */
  request: RunRequest | null
  /** Why request is null, shown next to the disabled button. */
  unavailable: string | null
  /** Opens the single-run detail for one cell. */
  onOpen: (row: CompareRow, column: TargetId) => void
}

interface Progress {
  algorithm: AlgorithmId
  done: number
  total: number
}

export default function CompareSection({ request, unavailable, onOpen }: Props) {
  const [rows, setRows] = useState<CompareRow[]>([])
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Every row searched in this visit, so the same setup is never searched twice.
  const cache = useRef(new Map<string, CompareRow>())

  const key = request ? setupKey(request) : null
  const shown = key !== null && rows.some((row) => row.key === key)

  async function add() {
    if (!request || progress) return
    setError(null)
    const cached = cache.current.get(setupKey(request))
    if (cached) {
      setRows((previous) => putRow(previous, cached))
      return
    }
    const algorithm = request.params.algorithm
    setProgress({ algorithm, done: 0, total: SEARCHES_PER_ROW })
    try {
      const row = await computeRow(request, (done, total) => setProgress({ algorithm, done, total }))
      cache.current.set(row.key, row)
      setRows((previous) => putRow(previous, row))
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setProgress(null)
    }
  }

  let status = unavailable ?? ''
  if (!unavailable && request) {
    const name = algorithmLabel(request.params.algorithm)
    if (shown) status = `${name} with this setup is already in the grid.`
    else if (rows.some((row) => row.algorithm === request.params.algorithm)) {
      status = `Replaces the ${name} row with the setup on the left.`
    }
  }

  return (
    <Panel id="compare" title="Compare all algorithms"
      description="The highest noise level each algorithm survives on each noise option, without and with ZNE."
      actions={
        <Button onClick={() => setRows([])} disabled={rows.length === 0 || progress !== null}>
          Reset comparison
        </Button>
      }>
      <div className="compare-actions">
        <Button variant="primary-inline" onClick={add} disabled={!request || shown || progress !== null}>
          {request ? `Add ${algorithmLabel(request.params.algorithm)} to the grid` : 'Add to the grid'}
        </Button>
        <span className="compare-status" aria-live="polite">{status}</span>
      </div>
      <p className="compare-note">
        Each cell is the highest slider value (1 to 100) that passes, shown as <b>without → with ZNE (gain)</b>.
        The site tries the slider values itself, so the noise slider and the devices picked on the left do not
        change the grid. The algorithm inputs, noise type and shots do. Columns are always all four noise
        options. Click a cell to run that algorithm on that noise option at your slider value.
      </p>
      {error && <ErrorNote message={error} />}
      {progress && (
        <div className="compare-progress">
          <span>
            <Spinner />{' '}Searching {algorithmLabel(progress.algorithm)}: {progress.done} of {progress.total} searches
          </span>
          <progress value={progress.done} max={progress.total} />
        </div>
      )}
      <CompareGrid rows={rows} onOpen={onOpen} />
      <Legend items={[
        { label: 'Above 66 with ZNE', color: 'var(--pass-bg)' },
        { label: '33 to 66', color: 'var(--recovered-bg)' },
        { label: 'Below 33', color: 'var(--fail-bg)' },
      ]} />
      <p className="compare-note">
        ± a few points from shot noise (1024 shots). Hover a cell to see the noise type the Uniform noise
        column used.
      </p>
    </Panel>
  )
}
