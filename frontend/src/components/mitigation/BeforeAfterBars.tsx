// Raw score vs. ZNE score as two bars, with the pass line and the classical baseline.
import { percent } from '../../lib/format'

interface Props {
  raw: number
  mitigated: number
  reliable: boolean
  passLine: number
  baseline: number
}

export default function BeforeAfterBars({ raw, mitigated, reliable, passLine, baseline }: Props) {
  const rows = [
    { label: 'Raw (no help)', value: raw, color: 'var(--noisy)' },
    { label: reliable ? 'With ZNE' : 'With ZNE (not trusted)', value: mitigated,
      color: reliable ? 'var(--recovered)' : 'var(--ideal)' },
  ]
  return (
    <div className="bars">
      {rows.map((row) => (
        <div key={row.label} className="bars-row">
          <span className="bars-label">{row.label}</span>
          <div className="bars-track">
            <div className="bars-fill" style={{ width: `${row.value * 100}%`, background: row.color }} />
            <i className="bars-pass" style={{ left: `${passLine * 100}%` }} title={`Pass line ${percent(passLine)}`} />
            {baseline > 0 && (
              <i className="bars-baseline" style={{ left: `${baseline * 100}%` }}
                title={`Classical baseline ${percent(baseline)}`} />
            )}
          </div>
          <b className="bars-value">{percent(row.value)}</b>
        </div>
      ))}
    </div>
  )
}
