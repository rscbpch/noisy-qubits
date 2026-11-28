// Most likely outcomes histogram (Member 3).
// Reads the "counts" field of the /api/run result.
import type { ReactNode } from 'react'

export interface HistogramProps {
  /** Bitstring -> how many shots gave it. */
  counts: Record<string, number>
  shots: number
  /** How many outcomes to show. 8 by default, as in the plan. */
  topN?: number
}

interface Outcome {
  bits: string
  count: number
}

export default function Histogram({ counts, shots, topN = 8 }: HistogramProps) {
  // Turn the counts object into a list, then sort it from biggest to smallest.
  const all: Outcome[] = []
  for (const bits in counts) {
    all.push({ bits: bits, count: counts[bits] })
  }
  all.sort((a, b) => b.count - a.count)

  if (all.length === 0) {
    return <p style={{ color: 'var(--muted)', margin: 0 }}>No outcomes yet. Click Run.</p>
  }

  // Keep only the top outcomes.
  const top: Outcome[] = []
  for (let i = 0; i < all.length && i < topN; i++) {
    top.push(all[i])
  }

  // Bars are drawn relative to the tallest bar, so small bars stay readable.
  const biggest = top[0].count
  const rows: ReactNode[] = []
  for (let i = 0; i < top.length; i++) {
    const item = top[i]
    const widthPercent = (item.count / biggest) * 100
    const shotPercent = (item.count / shots) * 100
    rows.push(
      <div
        key={item.bits}
        title={item.bits + ': ' + item.count + ' of ' + shots + ' shots'}
        style={{ display: 'grid', gridTemplateColumns: '9.5em 1fr 4.5em', gap: 10, alignItems: 'center' }}
      >
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--label)' }}>{item.bits}</span>
        <div style={{ background: 'var(--hover)', borderRadius: 'var(--radius-small)', height: 18 }}>
          <div
            style={{
              width: widthPercent + '%',
              height: '100%',
              background: 'var(--noisy)',
              borderRadius: 'var(--radius-small)',
            }}
          />
        </div>
        <span style={{ fontSize: 13, color: 'var(--text)', textAlign: 'right' }}>{shotPercent.toFixed(1)}%</span>
      </div>,
    )
  }

  // Everything that is not in the top list.
  let otherShots = shots
  for (let i = 0; i < top.length; i++) {
    otherShots = otherShots - top[i].count
  }
  const otherOutcomes = all.length - top.length

  return (
    <div>
      <p style={{ margin: '0 0 12px', color: 'var(--muted)', fontSize: 13 }}>
        Top {top.length} of {all.length} outcomes, out of {shots} shots
      </p>
      <div style={{ display: 'grid', gap: 6 }}>{rows}</div>
      {otherOutcomes > 0 && (
        <p style={{ margin: '10px 0 0', color: 'var(--muted)', fontSize: 13 }}>
          Other {otherOutcomes} outcomes: {((otherShots / shots) * 100).toFixed(1)}%
        </p>
      )}
    </div>
  )
}