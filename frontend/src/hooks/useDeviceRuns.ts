import { useState } from 'react'
import { runTest } from '../api/client'
import type { RunResponse } from '../api/types'
import type { Bar } from '../components/devices/DeviceComparison'
import { toRequest } from '../lib/toRequest'
import { targetLabel, type Settings, type TargetId } from '../settings'

interface Row {
  target: TargetId
  result: RunResponse | null
  error: string | null
}

interface Outcome {
  key: string
  rows: Row[]
}
interface MainRun {
  result: RunResponse | null
  error: string | null
  running: boolean
}
export function useDeviceRuns(settings: Settings, main: MainRun) {
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [running, setRunning] = useState(false)

  const others = settings.targets.slice(1).map((target) => ({ target, request: toRequest(settings, target) }))
  const key = JSON.stringify(others)
  const current = outcome?.key === key ? outcome : null

  async function run() {
    if (running || others.some((o) => !o.request)) return
    setRunning(true)
    setOutcome(null)
    const settled = await Promise.allSettled(others.map((o) => runTest(o.request!)))
    setOutcome({
      key,
      rows: settled.map((s, i) => ({
        target: others[i].target,
        result: s.status === 'fulfilled' ? s.value : null,
        error: s.status === 'rejected' ? (s.reason as Error).message : null,
      })),
    })
    setRunning(false)
  }

  const rows: Row[] = [
    { target: settings.targets[0], result: main.result, error: main.error },
    ...others.map((o) => current?.rows.find((r) => r.target === o.target) ?? { target: o.target, result: null, error: null }),
  ]

  const bars: Bar[] = rows.map(({ target, result, error }) => ({
    id: target,
    label: targetLabel(target),
    score: result?.score ?? null,
    status: result?.verdict,
    error: error ?? undefined,
  }))

  // Pass line and baseline depend on the algorithm only, so any result will do.
  const reference = rows.find((r) => r.result)?.result ?? null

  return {
    bars,
    passLine: reference?.passLine,
    baseline: reference?.baseline,
    hasResults: reference !== null,
    loading: running || main.running,
    run,
  }
}
