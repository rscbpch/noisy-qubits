// Member 3 builds the histogram that goes here.
import type { RunResponse } from '../../api/types'
import Loading from '../ui/Loading'
import Section from '../ui/Section'
import Histogram from './Histogram'

export default function OutcomesSection({ result, running = false }: { result: RunResponse | null; running?: boolean }) {
  return (
    <Section title="Most likely outcomes">
      {running && !result
        ? <Loading text="Measuring the qubits..." />
        : <Histogram counts={result?.counts ?? {}} shots={result?.shots ?? 0} />}
    </Section>
  )
}
