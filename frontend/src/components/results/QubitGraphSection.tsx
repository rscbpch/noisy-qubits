// Member 3 builds the graph that goes here.
// The per-qubit graph .
import type { RunResponse } from '../../api/types'
import Legend from '../ui/Legend'
import Section from '../ui/Section'
import QubitGraph from './QubitGraph'

export default function QubitGraphSection({ result }: { result: RunResponse | null }) {
  return (
    <Section title="Chance each qubit reads 1">
      <Legend items={[
        { label: 'Ideal (no noise)', color: 'var(--ideal)' },
        { label: 'Noisy result', color: 'var(--noisy)' },
      ]} />
      <QubitGraph perQubit={result?.perQubit ?? []} />
    </Section>
  )
}