// A spinning circle with a short message, for anything still waiting on the API.
// With slowHint, after a while it adds a hint: the free server may be waking up.
// Use slowHint once per page (the main message), not in every section.
import { useEffect, useState } from 'react'
import './Loading.css'

/** Seconds before the "taking longer than usual" hint appears. */
const SLOW_AFTER_S = 10

/** The spinning circle alone, sized to the text around it (e.g. inside a button). */
export function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}

interface Props {
  text: string
  /** Show the "server may be waking up" hint after a while. */
  slowHint?: boolean
}

export default function Loading({ text, slowHint = false }: Props) {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!slowHint) return
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_S * 1000)
    return () => clearTimeout(timer)
  }, [slowHint])

  return (
    <div className="loading" role="status">
      <Spinner />
      <div>
        <span>{text}</span>
        {slow && (
          <small className="loading-slow">
            Taking longer than usual. The free server may be waking up or busy, which can take up to a minute.
          </small>
        )}
      </div>
    </div>
  )
}
