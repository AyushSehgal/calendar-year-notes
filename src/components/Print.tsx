import { useState } from 'react'
import { createPortal } from 'react-dom'
import { layoutMonth, monthCells } from '../lib/calendar'
import { ordinal } from '../lib/parse'
import { MONTHS, type Item } from '../lib/types'
import { cellContents, MonthGrid } from './MonthGrid'

export interface PrintJob {
  months: number[]
  year: boolean
}

/** Picks what to print. */
export function PrintDialog({ pageName, year, month, onPrint, onClose }: { pageName: string; year: number; month: number; onPrint: (job: PrintJob) => void; onClose: () => void }) {
  const [which, setWhich] = useState<'this' | 'all' | 'none'>('this')
  const [yearSheet, setYearSheet] = useState(true)
  const months = which === 'all' ? [...Array(12).keys()] : which === 'this' ? [month] : []
  const sheets = months.length + (yearSheet ? 1 : 0)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (sheets) onPrint({ months, year: yearSheet })
      }}
    >
      <h3>
        Print {pageName} {year}
      </h3>
      <fieldset>
        <p className="lg">Months</p>
        <div className="opts">
          <label className="opt"><input type="radio" name="which" checked={which === 'this'} onChange={() => setWhich('this')} /> {MONTHS[month]} only</label>
          <label className="opt"><input type="radio" name="which" checked={which === 'all'} onChange={() => setWhich('all')} /> All 12 months, one per sheet</label>
          <label className="opt"><input type="radio" name="which" checked={which === 'none'} onChange={() => setWhich('none')} /> No month sheets</label>
        </div>
        <p className="lg">Year</p>
        <label className="opt"><input type="checkbox" checked={yearSheet} onChange={(e) => setYearSheet(e.target.checked)} /> The whole year on one sheet</label>
      </fieldset>
      <p className="by">
        {sheets} {sheets === 1 ? 'sheet' : 'sheets'}, US Letter landscape. Turn on “Background graphics” in the print dialog for shaded weekends.
      </p>
      <div className="acts">
        <button type="button" className="btn" style={{ marginLeft: 'auto' }} onClick={onClose}>
          Cancel
        </button>
        <button className="btn pri" disabled={!sheets}>
          Print
        </button>
      </div>
    </form>
  )
}

/** The sheets themselves: hidden on screen, the only thing on paper. */
export function PrintSheets({ job, items, pageName, year }: { job: PrintJob; items: Item[]; pageName: string; year: number }) {
  return createPortal(
    <div className="print-root">
      {job.year && <YearSheet items={items} pageName={pageName} year={year} />}
      {job.months.map((m) => (
        <MonthSheet key={m} items={items} pageName={pageName} year={year} month={m} />
      ))}
    </div>,
    document.body,
  )
}

const LINES = 4

function MonthSheet({ items, pageName, year, month }: { items: Item[]; pageName: string; year: number; month: number }) {
  const layout = layoutMonth(items, year, month)
  // what didn't fit in its square goes to the notes at the bottom
  const overflow = layout.cells.filter((c) => c.inMonth).flatMap((c) => cellContents(layout, c, LINES).rest.map((i) => ({ day: c.date, i })))
  return (
    <section className="sheet">
      <div className="sh-head">
        <h1>{MONTHS[month]}</h1>
        <span>{year}</span>
      </div>
      <div className="sh-sub">{pageName}</div>
      <MonthGrid layout={layout} lines={LINES} monthName={MONTHS[month]} />
      <div className="sh-notes">
        <h3>Notes</h3>
        {layout.undated.map((i) => (
          <div key={i.id} className={`c-${i.color}`}>{i.text}</div>
        ))}
        {overflow.map(({ day, i }) => (
          <div key={i.id} className={`c-${i.color}`}>
            <b>{ordinal(day)}</b> {i.time ? i.time.slice(0, 5) + ' ' : ''}
            {i.text}
          </div>
        ))}
        {!layout.undated.length && !overflow.length && <div className="blank" />}
      </div>
    </section>
  )
}

const YEAR_LINES = 6

function YearSheet({ items, pageName, year }: { items: Item[]; pageName: string; year: number }) {
  return (
    <section className="sheet ys">
      <div className="sh-head">
        <h1>{pageName}</h1>
        <span>{year}</span>
      </div>
      <div className="ys-months">
        {MONTHS.map((name, m) => {
          const dated = items.filter((i) => i.month === m && i.day != null).sort((a, b) => a.day! - b.day! || (a.time ?? '').localeCompare(b.time ?? ''))
          const undated = items.filter((i) => i.month === m && i.day == null).length
          const shown = dated.length > YEAR_LINES ? dated.slice(0, YEAR_LINES - 1) : dated
          const hidden = dated.length - shown.length + undated
          return (
            <div key={m} className="ys-m">
              <h2>{name}</h2>
              <div className="ys-mini">
                {'SMTWTFS'.split('').map((h, k) => (
                  <b key={k}>{h}</b>
                ))}
                {monthCells(year, m).map((c, k) => {
                  if (!c.inMonth) return <span key={k} />
                  const hit = dated.some((i) => i.day === c.date)
                  const inRange = dated.some((i) => i.end_day != null && i.end_day > i.day! && c.date > i.day! && c.date <= i.end_day)
                  return (
                    <span key={k} className={hit ? 'hit' : inRange ? 'rng' : undefined}>
                      {c.date}
                    </span>
                  )
                })}
              </div>
              <div className="ys-list">
                {shown.map((i) => (
                  <div key={i.id} className={`c-${i.color}`}>
                    <b>{i.end_day && i.end_day > i.day! ? `${i.day}–${i.end_day}` : i.day}</b>
                    {i.text}
                  </div>
                ))}
                {hidden > 0 && <div className="ys-more">+{hidden} more on the {name} sheet</div>}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
