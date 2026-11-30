// Shown before the first run: what the three results mean (plan, Section 9.1).
import StatusPill from '../ui/StatusPill'
import Panel from '../ui/Panel'
import './AlgorithmChooser.css'

const VERDICTS = [
  { verdict: 'PASS', text: 'The success rate is at least 50% of the ideal one (75% for Simon\'s), with no help.' },
  { verdict: 'RECOVERED', text: 'It failed at first, but passed after zero-noise extrapolation (ZNE).' },
  { verdict: 'FAIL', text: 'It did not pass, even with ZNE. The noise was too strong to rescue.' },
] as const

export default function VerdictGuide() {
  return (
    <Panel id="verdicts" title="What the result means"
      description="Every run ends with one of three results, measured against the algorithm's ideal success rate.">
      <ul className="verdicts">
        {VERDICTS.map(({ verdict, text }) => (
          <li key={verdict}>
            <StatusPill verdict={verdict} />
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
