// The menu above the results. Each link jumps to a panel on the same page, and
// the panel being read is highlighted.
import { useEffect, useState } from 'react'
import './SectionNav.css'

interface Props {
  sections: readonly { id: string; label: string }[]
}

export default function SectionNav({ sections }: Props) {
  const [active, setActive] = useState(sections[0]?.id)

  useEffect(() => {
    // The active panel is the last one whose top has scrolled under the menu.
    function update() {
      // Panels stop just under the sticky bar, whose height changes when the menu wraps.
      const bar = document.querySelector('.report-bar')?.getBoundingClientRect().height ?? 0
      document.documentElement.style.setProperty('--report-bar-height', `${Math.ceil(bar)}px`)
      const line = (document.querySelector('.section-nav')?.getBoundingClientRect().bottom ?? 0) + 24 // just under the menu
      let current = sections[0]?.id
      for (const { id } of sections) {
        const top = document.getElementById(id)?.getBoundingClientRect().top
        if (top !== undefined && top <= line) current = id
      }
      // At the very bottom, the last panel may never reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        current = sections[sections.length - 1]?.id
      }
      setActive(current)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [sections])

  return (
    <nav className="section-nav" aria-label="Sections">
      {sections.map((s) => (
        <a key={s.id} href={`#${s.id}`} aria-current={s.id === active ? 'location' : undefined}>
          {s.label}
        </a>
      ))}
    </nav>
  )
}
