// Member 3 builds the graph that goes here.
// The per-qubit graph .
import type { RunResponse } from '../../api/types'
import Legend from '../ui/Legend'
import Loading from '../ui/Loading'
import Section from '../ui/Section'
import QubitGraph from './QubitGraph'

export default function QubitGraphSection({ result, running = false }: { result: RunResponse | null; running?: boolean }) {
  return (
    <Section title="Chance each qubit reads 1">
      <Legend items={[
        { label: 'Ideal (no noise)', color: 'var(--ideal)' },
        { label: 'Noisy result', color: 'var(--noisy)' },
      ]} />
      {running && !result
        ? <Loading text="Measuring the qubits..." />
        : <QubitGraph perQubit={result?.perQubit ?? []} />}
    </Section>
  )
}