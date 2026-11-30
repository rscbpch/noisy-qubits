// The left panel: step 1 is the circuit, step 2 is the noise, then Run.
// Each control is its own component: move the lines below to change their order.
import type { FormEvent, ReactNode } from 'react'
import type { AlgorithmInfo, DeviceInfo, ValidationError } from '../../api/types'
import { checkParams, checkShots } from '../../lib/validation'
import type { CircuitSource } from '../../settings'
import { checkExpected, type OwnCircuit } from '../qasm/ownCircuit'
import Segmented from '../ui/Segmented'
import AlgorithmInputs from './AlgorithmInputs'
import AlgorithmSelect from './AlgorithmSelect'
import DeviceChips from './DeviceChips'
import ErrorHandlingControls from './ErrorHandlingControls'
import NoiseSlider from './NoiseSlider'
import NoiseTypeControls from './NoiseTypeControls'
import OwnCircuitInputs from './OwnCircuitInputs'
import QubitSlider from './QubitSlider'
import RunButton from './RunButton'
import ShotsInput from './ShotsInput'
import type { ControlProps } from './types'
import './SetupPanel.css'

const SOURCES = [
  { id: 'algorithm', label: 'Built-in algorithm' },
  { id: 'own', label: 'My own circuit' },
] as const

interface Props extends ControlProps {
  source: CircuitSource
  onSourceChange: (source: CircuitSource) => void
  ownCircuit: OwnCircuit
  onOwnCircuitChange: (ownCircuit: OwnCircuit) => void
  /** True once the API has checked the latest own-circuit text and found no mistakes. */
  ownCircuitReady: boolean
  ownCircuitErrors: ValidationError[]
  algorithms: AlgorithmInfo[]
  devices: DeviceInfo[]
  running: boolean
  onRun: () => void
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="setup-step" aria-labelledby={`step-${number}`}>
      <h2 id={`step-${number}`} className="setup-title"><span>{number}</span>{title}</h2>
      {children}
    </section>
  )
}

export default function SetupPanel(props: Props) {
  const { settings, onChange, source, ownCircuit, algorithms, devices, running, onRun } = props
  const own = source === 'own'
  const checked = checkParams(settings)
  const noAlgorithm = !own && settings.algorithm === null
  const inputError = own || checked.ok || noAlgorithm ? null : checked.message
  const shotsError = checkShots(settings.shots)
  const blocked = own
    ? !props.ownCircuitReady || !!checkExpected(ownCircuit.expected)
    : noAlgorithm || !!inputError
  const controls = { settings, onChange }

  function submit(event: FormEvent) {
    event.preventDefault()
    onRun()
  }

  return (
    <form className="setup" onSubmit={submit} noValidate>
      <Step number={1} title="Circuit">
        <Segmented label="What to run" options={SOURCES} value={source} onChange={props.onSourceChange} />
        {own ? (
          <>
            <QubitSlider {...controls} />
            <OwnCircuitInputs ownCircuit={ownCircuit} numQubits={settings.nQubits}
              errors={props.ownCircuitErrors} onChange={props.onOwnCircuitChange} />
          </>
        ) : (
          <>
            <AlgorithmSelect {...controls} algorithms={algorithms} />
            <QubitSlider {...controls} algorithm={algorithms.find((a) => a.id === settings.algorithm)} />
            <AlgorithmInputs {...controls} />
            {inputError && <p className="error" role="alert">{inputError}</p>}
          </>
        )}
      </Step>

      <Step number={2} title="Noise">
        <DeviceChips {...controls} devices={devices} single={own} />
        <NoiseSlider {...controls} />
        <NoiseTypeControls {...controls} />
        <ShotsInput {...controls} />
        {shotsError && <p className="error" role="alert">{shotsError}</p>}
        <ErrorHandlingControls {...controls} forecast={!own} />
      </Step>

      <div className="setup-run">
        <RunButton label={own ? 'Run my circuit' : 'Run test'} running={running}
          disabled={blocked || !!shotsError} />
      </div>
    </form>
  )
}
