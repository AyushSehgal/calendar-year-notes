import { useState, type FormEvent } from 'react'
import { formatValue, ordinal, parseValue, sortItems } from '../lib/parse'
import { COLORS, MONTHS, SHORT_MONTHS, type Item } from '../lib/types'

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
          short={SHORT_MONTHS[m]}
          now={props.year === today.getFullYear() && m === today.getMonth()}
          items={props.items.filter((i) => i.month === m)}
        />
      ))}
    </div>
  )
}

function MonthCard({ month, name, short, now, items, loading, canEdit, onQuickAdd, onOpen, onMore }: Props & { month: number; name: string; short: string; now: boolean }) {
  const [text, setText] = useState('')
  const total = items.reduce((a, i) => a + (parseValue(i.value) ?? 0), 0)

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
        <h2 className="hand">{short}</h2>
        {total > 0 && <span className="mt">{formatValue(total)}</span>}
      </div>
      <ul>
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
      {i.value && <span className="v"> ({i.value})</span>}
      {i.score != null && (
        <span className="sc">
          {i.score}/10
          <i style={{ ['--w' as string]: `${Math.max(0, Math.min(10, i.score)) * 10}%` }} />
        </span>
      )}
    </button>
  )
}
