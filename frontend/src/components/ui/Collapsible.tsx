import type { ReactNode } from 'react'
import './Collapsible.css'

interface Props {
  title: string
  note?: string
  children: ReactNode
  /** Starts open unless this is false. */
  defaultOpen?: boolean
}

/** A box the user can open and close. */
export default function Collapsible({ title, note, children, defaultOpen = true }: Props) {
  return (
    <details className="collapsible" open={defaultOpen}>
      <summary>
        {title}
        {note && <span>{note}</span>}
      </summary>
      <div className="collapsible-inner">{children}</div>
    </details>
  )
}
