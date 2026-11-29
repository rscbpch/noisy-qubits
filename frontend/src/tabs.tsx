// Every tab, in display order. To add, remove or reorder a tab, edit this list.
import type { ReactNode } from 'react'
import type { AlgorithmId } from './api/types'
import AboutPanel from './components/about/AboutPanel'
import MitigationTab from './components/mitigation/MitigationTab'
import QasmTab, { type QasmTabState } from './components/qasm/QasmTab'
import ResultsTab, { type ResultsTabProps } from './components/results/ResultsTab'
import Placeholder from './components/ui/Placeholder'
import DeviceComparison, { type Bar } from './components/devices/DeviceComparison'
import BlochTab from './components/bloch/BlochTab'

/** What a tab may use to draw itself. */
export interface TabContext extends ResultsTabProps {
  algorithm: AlgorithmId
  qasmTab: QasmTabState
  devices: {
    bars: Bar[]
    passLine?: number
    baseline?: number
    hasResults: boolean
    loading: boolean
  }
}

interface Tab {
  id: string
  label: string
  render: (context: TabContext) => ReactNode
}

export const TABS = [
  { id: 'results', label: 'Circuit & results', render: (c) => <ResultsTab {...c} /> },
  { id: 'mitigation', label: 'Error mitigation', render: (c) => <MitigationTab {...c} /> },
  { id: 'qasm', label: 'QASM & import', render: (c) => <QasmTab {...c.qasmTab} /> },
  { id: 'bloch', label: 'Bloch sphere', render: (c) => <BlochTab result={c.result} /> },
  { id: 'statevector', label: 'State vector', render: () => <Placeholder title="State vector" owner="Member 3" /> },
  // { id: 'devices', label: 'Devices', render: () => <Placeholder title="Device comparison" owner="Member 4" /> },
  {
    id: 'devices',
    label: 'Devices',
    render: ({ devices: d }) => (
      <DeviceComparison
        bars={d.bars}
        passLine={d.passLine}
        baseline={d.baseline}
        loading={d.loading}
        {...(!d.hasResults && !d.loading && { subtitle: 'Pick devices on the left, then press Run to compare them.' })}
      />
    ),
  },
  { id: 'about', label: 'About', render: (c) => <AboutPanel algorithm={c.algorithm} /> },
] as const satisfies readonly Tab[]

export type TabId = (typeof TABS)[number]['id']
