// The test runs of this visit, newest first. Each run keeps its own settings, so
// its results stay on the page after the settings on the left change.
import { useRef, useState } from 'react'
import { getStates, runTest } from '../api/client'
import type { RunRequest, RunResponse, StatesResponse } from '../api/types'
import type { TargetId } from '../settings'

/** Older runs are dropped; nothing is stored between visits (plan, Section 13.1). */
export const MAX_RUNS = 10

export interface TargetRun {
  target: TargetId
  request: RunRequest
  result: RunResponse | null
  error: string | null
}

/** The state before measurement of the main result, from /api/states. */
export interface StatesOutcome {
  data: StatesResponse | null
  error: string | null
  loading: boolean
}

export interface RunRecord {
  id: number
  /** When the run started, as "14:02". */
  time: string
  /** One entry for each device picked. The first one is the main result. */
  targets: TargetRun[]
  /** Bloch vectors and state vector of the first target. */
  states: StatesOutcome
  running: boolean
}

export function useRunHistory() {
  const [runs, setRuns] = useState<RunRecord[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const nextId = useRef(1)

  function update(id: number, change: (run: RunRecord) => RunRecord) {
    setRuns((previous) => previous.map((run) => (run.id === id ? change(run) : run)))
  }

  /** Runs the same test on each target at the same time, and shows the new run. */
  async function run(requests: { target: TargetId; request: RunRequest }[]) {
    if (requests.length === 0) return
    const id = nextId.current++
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const targets = requests.map(({ target, request }) => ({ target, request, result: null, error: null }))
    const states: StatesOutcome = { data: null, error: null, loading: true }
    setRuns((previous) => [{ id, time, targets, states, running: true }, ...previous].slice(0, MAX_RUNS))
    setSelectedId(id)

    // A separate request, so the main result does not wait for the density matrix.
    const loadStates = getStates(requests[0].request).then(
      (data) => ({ data, error: null, loading: false }),
      (reason: Error) => ({ data: null, error: reason.message, loading: false }),
    ).then((outcome) => update(id, (r) => ({ ...r, states: outcome })))

    const loadTargets = requests.map(async ({ request }, index) => {
      let outcome: Pick<TargetRun, 'result' | 'error'>
      try {
        outcome = { result: await runTest(request), error: null }
      } catch (reason) {
        outcome = { result: null, error: (reason as Error).message }
      }
      update(id, (r) => ({ ...r, targets: r.targets.map((t, i) => (i === index ? { ...t, ...outcome } : t)) }))
    })

    await Promise.allSettled([loadStates, ...loadTargets])
    update(id, (r) => ({ ...r, running: false }))
  }

  const selected = runs.find((r) => r.id === selectedId) ?? runs[0] ?? null

  return {
    runs,
    selected,
    select: setSelectedId,
    running: runs.some((r) => r.running),
    run,
  }
}
