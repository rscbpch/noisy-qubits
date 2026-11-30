// Chance each qubit reads 1, ideal vs. noisy.
// Reads the "perQubit" field of the /api/run result.
import type { ReactNode } from 'react'
import type { QubitProbability } from '../../api/types'

const GRAPH_HEIGHT = 160
const BAR_WIDTH = 14

export default function QubitGraph({ perQubit }: { perQubit: QubitProbability[] }) {
  if (perQubit.length === 0) {
    return <p style={{ color: 'var(--muted)', margin: 0 }}>No result yet. Click Run.</p>
  }

  // One column per qubit: a grey bar (ideal) and a red bar (noisy).
  const columns: ReactNode[] = []
  for (let i = 0; i < perQubit.length; i++) {
    const item = perQubit[i]
    const idealHeight = item.ideal * GRAPH_HEIGHT
    const noisyHeight = item.noisy * GRAPH_HEIGHT
    const tip =
      'Qubit ' + item.qubit +
      ': ideal ' + (item.ideal * 100).toFixed(1) + '%, noisy ' + (item.noisy * 100).toFixed(1) + '%'

    columns.push(
      <div key={item.qubit} title={tip} style={{ flex: 1, minWidth: 26, textAlign: 'center' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 3,
            height: GRAPH_HEIGHT,
            borderBottom: '1px solid var(--line)',
          }}
        >
          <div
            style={{
              width: BAR_WIDTH,
              height: idealHeight,
              background: 'var(--ideal)',
              borderRadius: '3px 3px 0 0',
            }}
          />
          <div
            style={{
              width: BAR_WIDTH,
              height: noisyHeight,
              background: 'var(--noisy)',
              borderRadius: '3px 3px 0 0',
            }}
          />
        </div>
        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>q{item.qubit}</div>
      </div>,
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 4, overflowX: 'auto' }}>{columns}</div>
      <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: 13 }}>
        Bar height is the chance the qubit reads 1, from 0% to 100%.
      </p>
    </div>
  )
}