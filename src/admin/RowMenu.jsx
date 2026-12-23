import { useEffect, useRef, useState } from 'react'
import Icon from '../Icon.jsx'

// The ⋮ actions menu on a list row (notices, results, students). Fixed to the window, so a
// scrolling table can't clip it; opens upward near the bottom of the screen and follows its
// button while the page scrolls (closing once the button leaves the screen).
function place(btn) {
  const r = btn.getBoundingClientRect()
  if (r.bottom < 0 || r.top > window.innerHeight) return null
  const up = r.bottom + 230 > window.innerHeight && r.top > 230
  return { right: Math.max(8, window.innerWidth - r.right), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) }
}

// Arrow keys move between the items; Escape closes and returns focus to the button.
export default function RowMenu({ label, items, disabled }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const btn = useRef(null)
  const menu = useRef(null)
  useEffect(() => {
    if (!open) return
    menu.current?.querySelector('button')?.focus({ preventScroll: true })
    const onDown = (e) => { if (!btn.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); btn.current?.focus() }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const list = [...menu.current.querySelectorAll('button')]
        const i = list.indexOf(document.activeElement)
        list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus({ preventScroll: true })
      }
    }
    const follow = () => {
      const p = btn.current && place(btn.current)
      if (p) setPos(p)
      else setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', follow, { passive: true, capture: true })
    window.addEventListener('resize', follow)
    return () => {
      document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', follow, { capture: true }); window.removeEventListener('resize', follow)
    }
  }, [open])
  const toggle = () => {
    if (!open) setPos(place(btn.current))
    setOpen(!open)
  }
  return (
    <div className="row-menu">
      <button ref={btn} type="button" className="icon-btn" aria-label={label} title="Actions"
        aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.stopPropagation(); toggle() }} disabled={disabled}>
        <Icon name="more" />
      </button>
      {open && (
        <div ref={menu} className="row-menu-list" role="menu" style={pos}>
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" className={it.danger ? 'danger-item' : ''}
              onClick={(e) => { e.stopPropagation(); setOpen(false); it.onClick() }}>
              <Icon name={it.icon} /> {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
