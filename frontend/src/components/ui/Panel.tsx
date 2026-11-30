// A titled card for one topic of the page. The id lets the section menu jump to it.
import type { ReactNode } from 'react'
import './Panel.css'

interface Props {
  id?: string
  title: string
  description?: ReactNode
  /** Buttons shown on the right of the title. */
  actions?: ReactNode
  children: ReactNode
}

export default function Panel({ id, title, description, actions, children }: Props) {
  const headingId = id ? `${id}-title` : undefined
  return (
    <section id={id} className="panel" aria-labelledby={headingId}>
      <header className="panel-head">
        <div>
          <h2 id={headingId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="panel-actions">{actions}</div>}
      </header>
      {children}
    </section>
  )
}
