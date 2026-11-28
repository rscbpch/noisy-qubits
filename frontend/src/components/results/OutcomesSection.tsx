// Member 3 builds the histogram that goes here.
import type { RunResponse } from '../../api/types'
import Section from '../ui/Section'
import Histogram from './Histogram'

export default function OutcomesSection({ result }: { result: RunResponse | null }) {
  return (
    <Section title="Most likely outcomes">
      <Histogram counts={result?.counts ?? {}} shots={result?.shots ?? 0} />
    </Section>
  )
}
