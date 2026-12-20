import { useMemo } from 'react'
import { layoutMonth } from '../lib/calendar'
import { MONTHS, type Item } from '../lib/types'
import { MonthGrid } from './MonthGrid'

interface Props {
  items: Item[]
  year: number
  month: number
  loading: boolean
  onMonth: (month: number) => void
  onOpen: (item: Item) => void
  onDay: (day: number) => void
}

/** One month as a calendar grid: tidy squares, click a day or entry for the details. */
export function MonthView({ items, year, month, loading, onMonth, onOpen, onDay }: Props) {
  const layout = useMemo(() => layoutMonth(items, year, month), [items, year, month])
  const now = new Date()
  const today = now.getFullYear() === year && now.getMonth() === month ? now.getDate() : null
  const thisMonth = now.getFullYear() === year ? now.getMonth() : 0

  return (
    <section className="mv" aria-label={`${MONTHS[month]} ${year}`}>
      <div className="mv-head">
        <h2>
          {MONTHS[month]} <span>{year}</span>
        </h2>
        <div className="mv-nav">
          <button className="btn" onClick={() => onMonth(thisMonth)} disabled={month === thisMonth}>
            {now.getFullYear() === year ? 'Today' : 'January'}
          </button>
          <button className="btn sq" aria-label="Previous month" onClick={() => onMonth(month - 1)} disabled={month === 0}>
            ‹
          </button>
          <button className="btn sq" aria-label="Next month" onClick={() => onMonth(month + 1)} disabled={month === 11}>
            ›
          </button>
        </div>
      </div>
      {loading ? (
        <p className="empty">Loading…</p>
      ) : (
        <MonthGrid layout={layout} lines={3} today={today} onOpen={onOpen} onDay={onDay} monthName={MONTHS[month]} />
      )}
      <div className="mv-notes">
        <h3>No date this month</h3>
        {layout.undated.length ? (
          <div className="chips">
            {layout.undated.map((i) => (
              <button key={i.id} className={`chip c-${i.color}`} onClick={() => onOpen(i)}>
                {i.text}
              </button>
            ))}
          </div>
        ) : (
          <p className="empty">Nothing</p>
        )}
      </div>
    </section>
  )
}
