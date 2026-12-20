import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ordinal, sortItems } from '../lib/parse'
import { COLORS, MONTHS, type Item } from '../lib/types'

interface Props {
  items: Item[]
  year: number
  loading: boolean
  canEdit: boolean
  onQuickAdd: (month: number, text: string) => void
  onOpen: (item: Item) => void
  onMore: (month: number, text: string) => void
}

export function Board(props: Props) {
  const today = new Date()
  return (
    <div className="board">
      {MONTHS.map((name, m) => (
        <MonthCard
          {...props}
          key={m}
          month={m}
          name={name}
          now={props.year === today.getFullYear() && m === today.getMonth()}
          items={props.items.filter((i) => i.month === m)}
        />
      ))}
    </div>
  )
}

function MonthCard({ month, name, now, items, loading, canEdit, onQuickAdd, onOpen, onMore }: Props & { month: number; name: string; now: boolean }) {
  const [text, setText] = useState('')
  const list = useRef<HTMLUListElement>(null)
  const [fade, setFade] = useState('')
  // fade the edge(s) of a long list that has more to scroll to
  const measure = () => {
    const u = list.current
    if (!u) return
    const top = u.scrollTop > 2, bottom = u.scrollTop + u.clientHeight < u.scrollHeight - 2
    setFade((top ? 'ft ' : '') + (bottom ? 'fb' : ''))
  }
  useEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (list.current) ro.observe(list.current)
    return () => ro.disconnect()
  }, [items, loading])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    onQuickAdd(month, t)
    setText('')
  }

  return (
    <section className={'mo' + (now ? ' now' : '')} aria-label={name}>
      <div className="mh">
        <h2 className="display">{name}</h2>
      </div>
      <ul ref={list} className={fade || undefined} onScroll={measure}>
        {loading ? <li className="empty">Loading…</li> : sortItems(items).map((i) => (
          <li key={i.id}>
            <ItemLine item={i} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {canEdit && (
        <form className="qa" onSubmit={submit}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note" aria-label={`Add to ${name}`} autoComplete="off" />
          <button
            type="button"
            aria-label={`Add to ${name} with details`}
            onClick={() => {
              onMore(month, text.trim())
              setText('')
            }}
          >
            +
          </button>
        </form>
      )}
    </section>
  )
}

function ItemLine({ item: i, onOpen }: { item: Item; onOpen: (i: Item) => void }) {
  const color = COLORS.some(([c]) => c === i.color) ? i.color : 'blue'
  return (
    <button className={`it c-${color}`} onClick={() => onOpen(i)}>
      {i.day != null && (
        <span className="d">
          {i.end_day ? `${i.day}–${i.end_day}` : ordinal(i.day)}
          {i.time ? ' ' + i.time.slice(0, 5) : ''}:{' '}
        </span>
      )}
      {i.text}
    </button>
  )
}
