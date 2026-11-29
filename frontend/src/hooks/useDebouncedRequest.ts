// Calls the API shortly after the input stops changing, and ignores answers to
// older input.
import { useEffect, useState } from 'react'

const DELAY_MS = 300

interface Loaded<T> {
  key: string
  response: T | null
  failure: string | null
}

export interface RequestState<T> {
  /** There is nothing to send. */
  idle: boolean
  /** True while the answer for the latest input is not in yet. */
  loading: boolean
  /** The latest answer. It belongs to older input while loading is true. */
  response: T | null
  /** The call itself failed, for example because the API is off. */
  failure: string | null
}

/**
 * input is the request as JSON text, or null when there is nothing to send.
 * send must be the same function on every render (define it outside components).
 */
export function useDebouncedRequest<T>(
  input: string | null,
  send: (input: string) => Promise<T>,
): RequestState<T> {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null)

  useEffect(() => {
    if (input === null) return
    let outdated = false
    const timer = setTimeout(async () => {
      try {
        const response = await send(input)
        if (!outdated) setLoaded({ key: input, response, failure: null })
      } catch (reason) {
        if (!outdated) setLoaded({ key: input, response: null, failure: (reason as Error).message })
      }
    }, DELAY_MS)
    return () => {
      outdated = true
      clearTimeout(timer)
    }
  }, [input, send])

  if (input === null) return { idle: true, loading: false, response: null, failure: null }
  return {
    idle: false,
    loading: loaded?.key !== input,
    response: loaded?.response ?? null,
    failure: loaded?.key === input ? loaded.failure : null,
  }
}
