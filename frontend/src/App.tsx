// Connects the settings, the test run and the page areas. It has no styling or
// markup of its own.
import { useState } from 'react'
import { runCircuit, USE_MOCK } from './api/client'
import CompareSection from './components/compare/CompareSection'
import Header from './components/layout/Header'
import PageLayout from './components/layout/PageLayout'
import { EMPTY_OWN_CIRCUIT, runRequest } from './components/qasm/ownCircuit'
import SettingsPanel from './components/settings/SettingsPanel'
import Card from './components/ui/Card'
import Tabs from './components/ui/Tabs'
import { useCatalog } from './hooks/useCatalog'
import { useDeviceRuns } from './hooks/useDeviceRuns'
import { useManualRun } from './hooks/useManualRun'
import { useTestRun } from './hooks/useTestRun'
import { toNoiseSettings, toRequest } from './lib/toRequest'
import { checkParams } from './lib/validation'
import { INITIAL_SETTINGS, type Settings } from './settings'
import { TABS, type TabId } from './tabs'

export default function App() {
  const [settings, setSettings] = useState<Settings>(INITIAL_SETTINGS)
  const [tabId, setTabId] = useState<TabId>('results')
  // Kept here so the user's own circuit survives switching tabs.
  const [ownCircuit, setOwnCircuit] = useState(EMPTY_OWN_CIRCUIT)
  const { algorithms, devices, error: loadError } = useCatalog()
  const request = toRequest(settings)
  const noise = toNoiseSettings(settings)
  const checked = checkParams(settings)
  const test = useTestRun(request)
  const deviceRuns = useDeviceRuns(settings, test)
  // Kept here, so the result is still there after switching tabs.
  const circuitRun = useManualRun(runRequest(ownCircuit, settings.nQubits, noise), runCircuit)
  const tab = TABS.find((t) => t.id === tabId) ?? TABS[0]

  function run() {
    if (tabId !== 'devices') setTabId('results')
    test.run()
    deviceRuns.run()
  }

  return (
    <PageLayout
      header={<Header sampleData={USE_MOCK} />}
      sidebar={
        <SettingsPanel
          settings={settings}
          onChange={(changes) => setSettings((previous) => ({ ...previous, ...changes }))}
          algorithms={algorithms}
          devices={devices}
          running={test.running}
          onRun={run}
        />
      }
      main={
        <Card>
          <Tabs tabs={TABS} active={tab.id} onSelect={setTabId} />
          {loadError && <p className="error" role="alert">{loadError}</p>}
          {tab.render({
            algorithm: settings.algorithm,
            request,
            result: test.result,
            error: test.error,
            running: test.running,
            devices: deviceRuns,
            qasmTab: {
              params: checked.ok ? checked.params : null,
              numQubits: settings.nQubits,
              ownCircuit,
              onChange: setOwnCircuit,
              noise,
              circuitRun,
            },
          })}
        </Card>
      }
      below={<CompareSection request={request} result={test.result} />}
    />
  )
}
