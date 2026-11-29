// The ZNE picture: scores at noise x1, x2, x3, the fitted curve, and the value
// read at noise 0. Reads the "mitigation" field of the /api/run result.
import type { ZneData } from '../../api/types'
import { percent } from '../../lib/format'

const W = 520
const H = 250
const PAD = { left: 46, right: 16, top: 14, bottom: 38 }
const Y_TICKS = [0, 0.25, 0.5, 0.75, 1]

interface Props {
  zne: ZneData
  passLine: number
  baseline: number
}

export default function ZneChart({ zne, passLine, baseline }: Props) {
  const maxFactor = Math.max(...zne.factors, 1)
  const x = (factor: number) => PAD.left + (factor / maxFactor) * (W - PAD.left - PAD.right)
  const y = (score: number) => PAD.top + (1 - score) * (H - PAD.top - PAD.bottom)
  const xTicks = [0, ...zne.factors]
  const curve = zne.curve.map(([f, s]) => `${x(f).toFixed(1)},${y(s).toFixed(1)}`).join(' ')
  const estimateColor = zne.reliable ? 'var(--recovered)' : 'var(--muted)'

  return (
    <svg className="zne-chart" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`ZNE fit: scores ${zne.scores.map(percent).join(', ')} at noise ${zne.factors.join(', ')}; estimate at noise 0 is ${percent(zne.mitigated)}`}>
      {/* grid and y axis */}
      {Y_TICKS.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="zne-tick">{percent(t)}</text>
        </g>
      ))}
      {/* x axis */}
      {xTicks.map((f) => (
        <text key={f} x={x(f)} y={H - PAD.bottom + 16} textAnchor="middle" className="zne-tick">
          {f === 0 ? '0' : `x${f}`}
        </text>
      ))}
      <text x={(PAD.left + W - PAD.right) / 2} y={H - 4} textAnchor="middle" className="zne-axis">
        noise factor (x1 = the run as set, 0 = no noise)
      </text>

      {/* reference lines */}
      <line x1={PAD.left} x2={W - PAD.right} y1={y(passLine)} y2={y(passLine)}
        stroke="var(--ink)" strokeDasharray="6 4" />
      <text x={W - PAD.right} y={y(passLine) - 5} textAnchor="end" className="zne-tick">pass line</text>
      {baseline > 0 && (
        <line x1={PAD.left} x2={W - PAD.right} y1={y(baseline)} y2={y(baseline)}
          stroke="var(--ideal)" strokeDasharray="2 3" />
      )}

      {/* fitted curve, then the measured points on top */}
      {curve && <polyline points={curve} fill="none" stroke="var(--noisy)" strokeWidth={2} opacity={0.55} />}
      {zne.factors.map((f, i) => (
        <circle key={f} cx={x(f)} cy={y(zne.scores[i])} r={5} fill="var(--noisy)">
          <title>{`Noise x${f}: measured ${percent(zne.scores[i])}`}</title>
        </circle>
      ))}

      {/* the zero-noise estimate */}
      <rect x={x(0) - 6} y={y(zne.mitigated) - 6} width={12} height={12} fill={estimateColor}
        transform={`rotate(45 ${x(0)} ${y(zne.mitigated)})`}>
        <title>{`Estimate at noise 0: ${percent(zne.mitigated)}${zne.reliable ? '' : ' (not trusted)'}`}</title>
      </rect>
    </svg>
  )
}
