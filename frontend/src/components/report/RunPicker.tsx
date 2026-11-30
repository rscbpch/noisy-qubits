// "Showing: ..." above the results: picks which earlier run the page shows.
import { algorithmLabel } from '../../data/algorithms'
import type { RunRecord } from '../../hooks/useRunHistory'
import { targetLabel } from '../../settings'

function runLabel(run: RunRecord): string {
  const { request } = run.targets[0]
  const where = run.targets.map((t) => targetLabel(t.target)).join(' + ')
  const zne = request.zne ? ' · ZNE on' : ''
  return `${algorithmLabel(request.params.algorithm)} · ${where} · noise ${request.slider}${zne} · ${run.time}`
}

interface Props {
  runs: RunRecord[]
  selected: RunRecord
  onSelect: (id: number) => void
  /** True when the settings on the left no longer match the run shown. */
  stale: boolean
}

export default function RunPicker({ runs, selected, onSelect, stale }: Props) {
  return (
    <div className="run-picker">
      <label>
        <span>Showing</span>
        <select value={selected.id} onChange={(e) => onSelect(Number(e.target.value))}>
          {runs.map((run, index) => (
            <option key={run.id} value={run.id}>
              {index === 0 ? 'Latest: ' : ''}{runLabel(run)}{run.running ? ' (running)' : ''}
            </option>
          ))}
        </select>
      </label>
      {stale && (
        <span className="run-picker-note" aria-live="polite">
          This run used different settings from the ones on the left. Press Run test to run those.
        </span>
      )}
    </div>
  )
}
