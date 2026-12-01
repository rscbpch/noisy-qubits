// Connects the settings, the runs and the page areas. It has no styling or
// markup of its own.
import { useState } from 'react'
import { runCircuit, USE_MOCK } from './api/client'
import type { RunRequest } from './api/types'
import type { CompareRow } from './components/compare/compareData'
import CompareSection from './components/compare/CompareSection'
import Header from './components/layout/Header'
import PageLayout from './components/layout/PageLayout'
import { EMPTY_OWN_CIRCUIT, previewRequest, runRequest } from './components/qasm/ownCircuit'
import AlgorithmReport from './components/report/AlgorithmReport'
import OwnCircuitReport from './components/report/OwnCircuitReport'
import SetupPanel from './components/settings/SetupPanel'
import ErrorNote from './components/ui/ErrorNote'
import { useCatalog } from './hooks/useCatalog'
import { useCircuitPreview } from './hooks/useCircuitPreview'
import { useManualRun } from './hooks/useManualRun'
import { useRunHistory } from './hooks/useRunHistory'
import { toNoiseSettings, toRequest } from './lib/toRequest'
import { INITIAL_SETTINGS, type CircuitSource, type Settings, type TargetId } from './settings'

/** The same test on every device picked, or null while an input is invalid. */
function targetRequests(settings: Settings): { target: TargetId; request: RunRequest }[] | null {
  const list = settings.targets.map((target) => ({ target, request: toRequest(settings, target) }))
  return list.every((t) => t.request) ? (list as { target: TargetId; request: RunRequest }[]) : null
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(INITIAL_SETTINGS)
  const [source, setSource] = useState<CircuitSource>('algorithm')
  // Kept here so the user's own circuit survives switching to an algorithm and back.
  const [ownCircuit, setOwnCircuit] = useState(EMPTY_OWN_CIRCUIT)
  const own = source === 'own'

  const { algorithms, devices, error: loadError } = useCatalog()
  const requests = targetRequests(settings)
  const noise = toNoiseSettings(settings)
  const history = useRunHistory()
  const shown = history.selected
  // The run on screen no longer matches the settings on the left.
  const stale = shown !== null &&
    JSON.stringify(requests) !== JSON.stringify(shown.targets.map(({ target, request }) => ({ target, request })))

  // The own circuit is checked by the API only while it is the chosen source.
  const preview = useCircuitPreview(own ? previewRequest(ownCircuit, settings.nQubits) : null)
  const previewErrors = !preview.loading && preview.response && !preview.response.ok ? preview.response.errors : []
  const circuitRun = useManualRun(runRequest(ownCircuit, settings.nQubits, noise), runCircuit)

  function showResult() {
    // After React has drawn the run, bring its result into view.
    requestAnimationFrame(() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth' }))
  }

  function run() {
    if (own) circuitRun.run()
    else if (requests) history.run(requests)
    // In one column the results are under the settings, out of sight.
    if (window.matchMedia('(max-width: 900px)').matches) {
      requestAnimationFrame(() => document.querySelector('.page-main')?.scrollIntoView({ behavior: 'smooth' }))
    }
  }

  /** A compare grid cell: that algorithm on that noise option, at the slider on the left. */
  function openCell(row: CompareRow, column: TargetId) {
    // As toNoiseSettings(): noise type and readout error apply to uniform noise only.
    const request: RunRequest = {
      ...row.request,
      ...(column === 'uniform'
        ? { mode: 'uniform', device: undefined }
        : { mode: 'device', device: column, noiseType: 'depolarizing', readoutError: false }),
      slider: settings.slider,
      zne: settings.zne,
    }
    setSource('algorithm')
    const key = JSON.stringify([{ target: column, request }])
    const earlier = history.runs.find((r) => !r.running &&
      JSON.stringify(r.targets.map(({ target, request }) => ({ target, request }))) === key)
    if (earlier) history.select(earlier.id)
    else if (!history.running) history.run([{ target: column, request }])
    showResult()
  }

  let compareUnavailable: string | null = null
  if (own) compareUnavailable = 'Switch to Built-in algorithm on the left to add one to the grid.'
  else if (settings.algorithm === null) compareUnavailable = 'Select an algorithm on the left first.'
  else if (!requests) compareUnavailable = 'Fix the inputs on the left first.'

  return (
    <PageLayout
      header={<Header sampleData={USE_MOCK} />}
      sidebar={
        <SetupPanel
          settings={settings}
          onChange={(changes) => setSettings((previous) => ({ ...previous, ...changes }))}
          source={source}
          onSourceChange={setSource}
          ownCircuit={ownCircuit}
          onOwnCircuitChange={setOwnCircuit}
          ownCircuitReady={!preview.loading && !!preview.response?.ok}
          ownCircuitErrors={previewErrors}
          algorithms={algorithms}
          devices={devices}
          running={own ? circuitRun.running : history.running}
          onRun={run}
        />
      }
      main={
        <>
          {loadError && <ErrorNote message={loadError} />}
          {own ? (
            <OwnCircuitReport preview={preview} noise={noise} state={circuitRun} />
          ) : (
            <AlgorithmReport runs={history.runs} run={shown} onSelect={history.select} stale={stale}
              algorithm={settings.algorithm}
              onPickAlgorithm={(algorithm) => setSettings((previous) => ({ ...previous, algorithm }))}
              onPickOwnCircuit={() => setSource('own')} />
          )}
        </>
      }
      below={
        // Uniform settings, so the Uniform noise column uses the noise type picked on the left.
        <CompareSection request={own || !requests ? null : toRequest(settings, 'uniform')}
          unavailable={compareUnavailable} onOpen={openCell} />
      }
    />
  )
}
