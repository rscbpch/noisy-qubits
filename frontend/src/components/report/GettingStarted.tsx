// Shown before the first run, so a new visitor knows where to start.
import Panel from '../ui/Panel'
import './Report.css'

const STEPS = [
  { title: 'Pick a circuit', text: 'Choose a built-in algorithm, or switch to "My own circuit" to type gates or paste OpenQASM.' },
  { title: 'Add noise', text: 'Pick uniform noise or up to 3 fake IBM devices, and set the noise level. 50 is about a real device.' },
  { title: 'Run, then rescue', text: 'Press Run test to get PASS or FAIL. If it failed, turn on ZNE and run again. Every run is kept, so you can go back to it.' },
  { title: 'Compare algorithms', text: 'At the bottom, add each algorithm to the grid to see the highest noise level it survives on every device.' },
]

export default function GettingStarted() {
  return (
    <Panel id="start" title="How does noise break a quantum algorithm?"
      description="Set up a test on the left, then run it. The results appear here, one section under the other.">
      <ol className="start-steps">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <span>{index + 1}</span>
            <b>{step.title}</b>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
