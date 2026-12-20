import { fitDay, type Cell, type MonthLayout } from '../lib/calendar'
import type { Item } from '../lib/types'

export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** What a square shows: the multi-day lanes, the entries that fit and the ones that don't. */
export function cellContents(layout: MonthLayout, cell: Cell, lines: number) {
  const lanes = layout.lanesInWeek[cell.week]
  const spans = Array.from({ length: lanes }, (_, l) => layout.spans.find((s) => s.lane === l && cell.date >= s.day && cell.date <= s.end_day) ?? null)
  const { shown, rest } = fitDay(layout.byDay.get(cell.date) ?? [], lines - lanes)
  return { spans, shown, rest }
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '')

interface Props {
  layout: MonthLayout
  /** Lines a square holds before "+N more". */
  lines: number
  today?: number | null
  onOpen?: (item: Item) => void
  onDay?: (day: number) => void
  monthName: string
}

/** The seven-column grid shared by the month view and printed sheets. Without onOpen/onDay it is static. */
export function MonthGrid({ layout, lines, today, onOpen, onDay, monthName }: Props) {
  const live = !!onOpen
  return (
    <>
      <div className="mg-dow" aria-hidden="true">
        {DOW.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="mg" role={live ? 'grid' : undefined}>
        {layout.cells.map((c, k) => {
          const we = c.dow === 0 || c.dow === 6
          if (!c.inMonth)
            return (
              <div key={k} className={'mg-c out' + (we ? ' we' : '')}>
                <span className="mg-n">{c.date}</span>
              </div>
            )
          const { spans, shown, rest } = cellContents(layout, c, lines)
          const count = spans.filter(Boolean).length + shown.length + rest.length
          const open = (i: Item) => (e: { stopPropagation: () => void }) => {
            e.stopPropagation()
            onOpen?.(i)
          }
          return (
            <div key={k} className={'mg-c' + (we ? ' we' : '') + (today === c.date ? ' today' : '')} onClick={onDay ? () => onDay(c.date) : undefined}>
              {live ? (
                <button className="mg-n" aria-label={`${c.date} ${monthName}${count ? `, ${count} ${count === 1 ? 'entry' : 'entries'}` : ''}`} onClick={(e) => { e.stopPropagation(); onDay?.(c.date) }}>
                  {c.date}
                </button>
              ) : (
                <span className="mg-n">{c.date}</span>
              )}
              {spans.map((s, l) => {
                if (!s) return <div key={l} className="mg-lane" />
                const start = c.date === s.day, end = c.date === s.end_day
                const pos = start && end ? 'one' : start ? 'start' : end ? 'end' : 'mid'
                const label = start || c.col === 0 ? s.text : ''
                return live ? (
                  <button key={l} className={`mg-span ${pos} c-${s.color}`} title={s.text} onClick={open(s)} tabIndex={start ? 0 : -1}>
                    {label}
                  </button>
                ) : (
                  <div key={l} className={`mg-span ${pos} c-${s.color}`}>{label}</div>
                )
              })}
              {shown.map((i) =>
                live ? (
                  <button key={i.id} className={`mg-e c-${i.color}`} onClick={open(i)}>
                    {i.time && <span className="t">{hhmm(i.time)}</span>}
                    {i.text}
                  </button>
                ) : (
                  <div key={i.id} className={`mg-e c-${i.color}`}>
                    {i.time && <span className="t">{hhmm(i.time)}</span>}
                    {i.text}
                  </div>
                ),
              )}
              {rest.length > 0 &&
                (live ? (
                  <button className="mg-more" onClick={(e) => { e.stopPropagation(); onDay?.(c.date) }}>
                    +{rest.length} more
                  </button>
                ) : (
                  <span className="mg-more">+{rest.length} more ↓</span>
                ))}
            </div>
          )
        })}
      </div>
    </>
  )
}
