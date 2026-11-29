// The comparison section (Member 3): the grid, its progress bar and the reset.
// A row is added each time Run test finishes.
import { useEffect, useRef, useState } from 'react'
import type { AlgorithmId, RunRequest, RunResponse } from '../../api/types'
import { algorithmLabel } from '../../data/algorithms'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Legend from '../ui/Legend'
import CompareGrid from './CompareGrid'
import { computeRow, putRow, SEARCHES_PER_ROW, type CompareRow } from './compareData'
import './CompareSection.css'

interface Props {
  /** The settings of the last run and its result (null before the first run). */
  request: RunRequest | null
  result: RunResponse | null
}

interface Progress {
  algorithm: AlgorithmId
  done: number
  total: number
}

export default function CompareSection({ request, result }: Props) {
  const [rows, setRows] = useState<CompareRow[]>([])
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)
  // The last result that already got a row, and the line of rows waiting their turn.
  const lastResult = useRef<RunResponse | null>(null)
  const queue = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    if (request === null || result === null) return
    if (lastResult.current === result) return
    lastResult.current = result

    queue.current = queue.current.then(async () => {
      const algorithm = request.params.algorithm
      setError(null)
      setProgress({ algorithm: algorithm, done: 0, total: SEARCHES_PER_ROW })
      try {
        const row = await computeRow(request, (done, total) => {
          setProgress({ algorithm: algorithm, done: done, total: total })
        })
        setRows((previous) => putRow(previous, row))
      } catch (reason) {
        setError((reason as Error).message)
      } finally {
        setProgress(null)
      }
    })
  }, [request, result])

  function reset() {
    setRows([])
    setError(null)
  }

  return (
    <Card>
      <div className="compare-head">
        <h2>Compare algorithms</h2>
        <Button onClick={reset} disabled={rows.length === 0 || progress !== null}>
          Reset comparison
        </Button>
      </div>
      <p className="compare-note">
        Highest slider value (1 to 100) each algorithm passes, shown as <b>without → with ZNE (gain)</b>.
        A row is added each time you press <b>Run test</b> for an algorithm. Run another algorithm to
        add it, or run the same one again to refresh its row. Columns are always all
        four noise options: uniform noise and the three fake devices. Click a cell to open that run in
        the Circuit &amp; results tab. Press <b>Reset comparison</b> to start a new set.
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {progress && (
        <div className="compare-progress">
          <span>
            Computing {algorithmLabel(progress.algorithm)}: {progress.done} of {progress.total} searches
          </span>
          <progress value={progress.done} max={progress.total} />
        </div>
      )}
      <CompareGrid rows={rows} />
      <Legend items={[
        { label: 'Above 66 with ZNE', color: 'var(--pass-bg)' },
        { label: '33 to 66', color: 'var(--recovered-bg)' },
        { label: 'Below 33', color: 'var(--fail-bg)' },
      ]} />
      <p className="compare-note">
        ± a few points from shot noise (1024 shots). The Uniform noise column uses the noise type
        chosen when that row was run; hover a cell to see it.
      </p>
    </Card>
  )
}