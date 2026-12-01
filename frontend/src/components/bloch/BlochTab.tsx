// The Bloch sphere tab (Member 3): ideal and noisy side by side, one qubit at a time.
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { StatesOutcome } from '../../hooks/useRunHistory'
import ErrorNote from '../ui/ErrorNote'
import Loading from '../ui/Loading'
import Section from '../ui/Section'
import BlochSphere from './BlochSphere'

/** states: from /api/states for the run shown, or null before a run. */
export default function BlochTab({ states }: { states: StatesOutcome | null }) {
  const [qubit, setQubit] = useState(0)
  const list = states?.data?.bloch ?? []

  if (list.length === 0) {
    let body = <p style={{ color: 'var(--muted)', margin: 0 }}>No result yet. Click Run.</p>
    if (states?.loading) body = <Loading text="Computing the state before measurement..." />
    else if (states?.error) body = <ErrorNote message={states.error} />
    return (
      <Section title="Bloch sphere">
        {body}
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