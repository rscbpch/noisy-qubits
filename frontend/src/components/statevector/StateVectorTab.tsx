// The State vector tab (Member 3): the most likely basis states and summary numbers.
import type { ReactNode } from 'react'
import type { RunResponse, StateVectorRow } from '../../api/types'
import { percent } from '../../lib/format'
import Section from '../ui/Section'
import StatTiles from '../ui/StatTiles'

const headStyle = {
  padding: '6px 10px',
  textAlign: 'left' as const,
  fontSize: 13,
  color: 'var(--label)',
  borderBottom: '1px solid var(--line-input)',
}

const cellStyle = {
  padding: '6px 10px',
  fontSize: 13,
  color: 'var(--text)',
  borderBottom: '1px solid var(--line)',
}

// Writes an amplitude like "0.707 + 0.000i".
function amplitude(row: StateVectorRow): string {
  const sign = row.idealImag < 0 ? '-' : '+'
  return row.idealReal.toFixed(3) + ' ' + sign + ' ' + Math.abs(row.idealImag).toFixed(3) + 'i'
}

export default function StateVectorTab({ result }: { result: RunResponse | null }) {
  const data = result?.stateVector

  if (data === undefined) {
    return (
      <Section title="State vector">
        <p style={{ color: 'var(--muted)', margin: 0 }}>
          {result ? 'The API did not send the state vector for this run.' : 'No result yet. Click Run.'}
        </p>
      </Section>
    )
  }

  const rows: ReactNode[] = []
  for (let i = 0; i < data.rows.length; i++) {
    const row = data.rows[i]
    rows.push(
      <tr key={row.state}>
        <td style={{ ...cellStyle, fontFamily: 'var(--font-mono)' }}>{row.state}</td>
        <td style={{ ...cellStyle, fontFamily: 'var(--font-mono)' }}>{amplitude(row)}</td>
        <td style={cellStyle}>{percent(row.idealProbability)}</td>
        <td style={cellStyle}>{percent(row.noisyProbability)}</td>
      </tr>,
    )
  }

  return (
    <Section title="State vector">
      <StatTiles stats={[
        { label: 'State fidelity (ideal vs. noisy)', value: data.fidelity.toFixed(3) },
        { label: 'Purity Tr(ρ²)', value: data.purity.toFixed(3) },
        { label: 'Number of basis states (2^n)', value: String(data.numStates) },
        { label: 'Probability that stays in the ideal state', value: percent(data.stayProbability) },
      ]} />
      <p style={{ margin: '16px 0 8px', color: 'var(--muted)', fontSize: 13 }}>
        Top {data.rows.length} of {data.numStates} basis states.
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={headStyle}>Basis state</th>
              <th style={headStyle}>Ideal amplitude</th>
              <th style={headStyle}>Ideal probability</th>
              <th style={headStyle}>Noisy probability</th>
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
      <p style={{ margin: '12px 0 0', color: 'var(--muted)', fontSize: 13 }}>
        A noisy circuit ends in a mixed state with no single state vector, so the noisy side shows probabilities
        only. Only the state before measurement is shown.
      </p>
    </Section>
  )
}