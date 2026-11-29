// Sends the gate text to the API after the user stops typing. The text is only
// parsed in Python (gate_text.py), so the website and notebooks always agree.
import { useEffect, useState } from 'react'
import { validateGates } from '../api/client'
import type { ValidateResponse } from '../api/types'

const DELAY_MS = 300

interface Loaded {
  key: string
  response: ValidateResponse | null
  /** The check itself failed, for example because the API is off. */
  failure: string | null
}

export interface GatePreview {
  empty: boolean
  /** True while the answer for the latest text is not in yet. */
  loading: boolean
  /** The latest answer. It belongs to older text while loading is true. */
  response: ValidateResponse | null
  failure: string | null
}

export function useGatePreview(text: string, numQubits: number): GatePreview {
  // The text is sent as typed, so the line numbers match the box.
  const key = text.trim() === '' ? null : JSON.stringify({ text, numQubits })
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (key === null) return
    let outdated = false
    const timer = setTimeout(async () => {
      try {
        const response = await validateGates(JSON.parse(key) as { text: string; numQubits: number })
        if (!outdated) setLoaded({ key, response, failure: null })
      } catch (reason) {
        if (!outdated) setLoaded({ key, response: null, failure: (reason as Error).message })
      }
    }, DELAY_MS)
    return () => {
      outdated = true
      clearTimeout(timer)
    }
  }, [key])

  if (key === null) return { empty: true, loading: false, response: null, failure: null }
  return {
    empty: false,
    loading: loaded?.key !== key,
    response: loaded?.response ?? null,
    failure: loaded?.key === key ? loaded.failure : null,
  }
}
