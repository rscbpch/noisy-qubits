// The Bloch sphere tab (Member 3): ideal and noisy side by side, one qubit at a time.
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { RunResponse } from '../../api/types'
import Section from '../ui/Section'
import BlochSphere from './BlochSphere'

export default function BlochTab({ result }: { result: RunResponse | null }) {
  const [qubit, setQubit] = useState(0)
  const list = result?.bloch ?? []

  if (list.length === 0) {
    return (
      <Section title="Bloch sphere">
        <p style={{ color: 'var(--muted)', margin: 0 }}>
          {result ? 'The API did not send Bloch data for this run.' : 'No result yet. Click Run.'}
        </p>
      </Section>
    )
  }

  // If the qubit count got smaller, fall back to the first qubit.
  const item = list[qubit] ?? list[0]

  const options: ReactNode[] = []
  for (let i = 0; i < list.length; i++) {
    options.push(
      <option key={list[i].qubit} value={i}>
        Qubit {list[i].qubit}
      </option>,
    )
  }

  return (
    <Section title="Bloch sphere">
      <label style={{ display: 'block', marginBottom: 12, color: 'var(--label)', fontSize: 14 }}>
        Qubit{' '}
        <select value={qubit} onChange={(e) => setQubit(Number(e.target.value))}>
          {options}
        </select>
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <BlochSphere vector={item.ideal} color="#9ca8ba" title="Ideal (no noise)" />
        <BlochSphere vector={item.noisy} color="#790d16" title="Noisy result" />
      </div>
      <p style={{ margin: '12px 0 0', color: 'var(--muted)', fontSize: 13 }}>
        A shorter noisy arrow means the qubit lost purity. Entangled qubits have short arrows even with no noise, so
        compare with the ideal one. Only the state before measurement is shown.
      </p>
    </Section>
  )
}