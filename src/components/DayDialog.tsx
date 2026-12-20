import { useEffect, useRef, useState, type FormEvent } from 'react'
import { entriesOn } from '../lib/calendar'
import { ordinal } from '../lib/parse'
import type { Item } from '../lib/types'

interface Props {
  items: Item[]
  year: number
  month: number
  day: number
  canEdit: boolean
  onOpen: (item: Item) => void
  onAdd: (text: string) => void
  onMore: () => void
  onClose: () => void
}

/** Everything on one day, with a box to add to it. */
export function DayDialog({ items, year, month, day, canEdit, onOpen, onAdd, onMore, onClose }: Props) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // the dialog focuses its first button when it opens; with a mouse, start in the add box instead
  // (not on touch screens, where it would pop the keyboard up over the list)
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) return
    const f = requestAnimationFrame(() => input.current?.focus())
    return () => cancelAnimationFrame(f)
  }, [])
  const list = entriesOn(items, month, day)
  const title = new Date(year, month, day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    onAdd(text.trim())
    setText('')
  }

  return (
    <div className="day">
      <h3>{title}</h3>
      {list.length ? (
        <ul>
          {list.map((i) => (
            <li key={i.id}>
              <button className={`day-e c-${i.color}`} onClick={() => onOpen(i)}>
                <span className="t">{i.end_day ? `${ordinal(i.day!)}–${ordinal(i.end_day)}` : i.time ? i.time.slice(0, 5) : ''}</span>
                {i.text}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing on this day yet.</p>
      )}
      {canEdit && (
        <form className="qa" onSubmit={submit}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Add to the ${ordinal(day)}`} aria-label={`Add to the ${ordinal(day)}`} autoComplete="off" ref={input} />
          <button type="button" aria-label="Add with details" onClick={onMore}>
            +
          </button>
        </form>
      )}
      <div className="acts">
        <button className="btn" style={{ marginLeft: 'auto' }} onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  )
}
