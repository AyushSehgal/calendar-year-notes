import type { Item } from './types'

/** One square of a month grid. Squares outside the month pad the first and last week. */
export interface Cell {
  date: number
  inMonth: boolean
  /** 0 = Sunday */
  dow: number
  week: number
  col: number
}

export const daysIn = (year: number, month: number) => new Date(year, month + 1, 0).getDate()

/** The squares of a month, in whole weeks starting on `weekStart` (0 = Sunday). */
export function monthCells(year: number, month: number, weekStart = 0): Cell[] {
  const lead = (new Date(year, month, 1).getDay() - weekStart + 7) % 7
  const total = Math.ceil((lead + daysIn(year, month)) / 7) * 7
  return Array.from({ length: total }, (_, k) => {
    const d = new Date(year, month, k - lead + 1)
    return { date: d.getDate(), inMonth: d.getMonth() === month, dow: d.getDay(), week: Math.floor(k / 7), col: k % 7 }
  })
}

export type Span = Item & { day: number; end_day: number; lane: number }

export interface MonthLayout {
  cells: Cell[]
  /** Multi-day entries, each on a lane so overlapping ones stack the same way in every square. */
  spans: Span[]
  /** How many span lanes each week needs, so single-day entries line up below them. */
  lanesInWeek: number[]
  /** Single-day entries by day of the month, untimed first, then by time, then in the order added. */
  byDay: Map<number, Item[]>
  /** Entries in this month with no date. */
  undated: Item[]
}

const byTime = (a: Item, b: Item) => (a.time ?? '').localeCompare(b.time ?? '') || a.created_at.localeCompare(b.created_at)

export function layoutMonth(items: Item[], year: number, month: number, weekStart = 0): MonthLayout {
  const cells = monthCells(year, month, weekStart)
  const last = daysIn(year, month)
  const mine = items.filter((i) => i.month === month)

  const spans: Span[] = []
  const lanes: Span[][] = []
  const ranged = mine
    .filter((i) => i.day != null && i.day <= last && i.end_day != null && i.end_day > i.day)
    .sort((a, b) => a.day! - b.day! || b.end_day! - a.end_day! || a.created_at.localeCompare(b.created_at))
  for (const i of ranged) {
    const s = { ...i, day: i.day!, end_day: Math.min(i.end_day!, last), lane: 0 }
    while (lanes[s.lane]?.some((o) => s.day <= o.end_day && s.end_day >= o.day)) s.lane++
    ;(lanes[s.lane] ??= []).push(s)
    spans.push(s)
  }

  const weeks = cells.length / 7
  const lanesInWeek = Array.from({ length: weeks }, (_, w) => {
    const days = cells.filter((c) => c.week === w && c.inMonth).map((c) => c.date)
    const first = days[0], end = days[days.length - 1]
    return spans.reduce((n, s) => (s.day <= end && s.end_day >= first ? Math.max(n, s.lane + 1) : n), 0)
  })

  const byDay = new Map<number, Item[]>()
  for (const i of mine) {
    if (i.day == null || i.day > last || (i.end_day != null && i.end_day > i.day)) continue
    byDay.set(i.day, [...(byDay.get(i.day) ?? []), i])
  }
  for (const list of byDay.values()) list.sort(byTime)

  const undated = mine.filter((i) => i.day == null).sort((a, b) => a.created_at.localeCompare(b.created_at))
  return { cells, spans, lanesInWeek, byDay, undated }
}

/** Splits a day's entries into those that fit in `room` lines and the rest; one line goes to "+N more". */
export function fitDay<T>(list: T[], room: number): { shown: T[]; rest: T[] } {
  const fits = Math.max(0, room)
  if (list.length <= fits) return { shown: list, rest: [] }
  const shown = list.slice(0, Math.max(0, fits - 1))
  return { shown, rest: list.slice(shown.length) }
}

/** Everything on a given day, multi-day entries included. */
export function entriesOn(items: Item[], month: number, day: number): Item[] {
  return items
    .filter((i) => i.month === month && i.day != null && (i.day === day || (i.end_day != null && i.end_day > i.day && day >= i.day && day <= i.end_day)))
    .sort((a, b) => Number(b.end_day != null) - Number(a.end_day != null) || byTime(a, b))
}
