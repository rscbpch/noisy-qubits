// A run the user starts with a button.
import { useState } from 'react'

/** The outcome of one run, remembered with the request that produced it. */
interface Outcome<Response> {
  key: string
  result: Response | null
  error: string | null
}

/** request is null while an input is invalid. */
export function useManualRun<Request, Response>(
  request: Request | null,
  send: (request: Request) => Promise<Response>,
) {
  const [outcome, setOutcome] = useState<Outcome<Response> | null>(null)
  const [running, setRunning] = useState(false)
  const key = JSON.stringify(request)
  // Show an outcome only while the inputs still match it, so an old result is
  // never shown next to new settings.
  const current = outcome?.key === key ? outcome : null

  async function run() {
    if (!request || running) return
    setRunning(true)
    setOutcome(null)
    try {
      setOutcome({ key, result: await send(request), error: null })
    } catch (reason) {
      setOutcome({ key, result: null, error: (reason as Error).message })
    } finally {
      setRunning(false)
    }
  }

  return { result: current?.result ?? null, error: current?.error ?? null, running, run }
}
