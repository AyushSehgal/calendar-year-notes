import { describe, expect, it } from 'vitest'
import { entriesOn, fitDay, layoutMonth, monthCells } from './calendar'
import type { Item } from './types'

let n = 0
const item = (p: Partial<Item>): Item => ({
  id: String(++n), page_id: 'p', month: 2, day: null, end_day: null, time: null, text: 'x', color: 'blue', created_by: null,
  created_at: `2027-01-01T00:00:${String(n).padStart(2, '0')}Z`, ...p,
})

describe('monthCells', () => {
  it('pads March 2027 to whole Sunday-first weeks', () => {
    const cells = monthCells(2027, 2)
    expect(cells).toHaveLength(35)
    expect(cells[0]).toMatchObject({ date: 28, inMonth: false, dow: 0 })
    expect(cells[1]).toMatchObject({ date: 1, inMonth: true, dow: 1, week: 0, col: 1 })
    expect(cells.filter((c) => c.inMonth)).toHaveLength(31)
  })
  it('can start weeks on Monday', () => {
    expect(monthCells(2027, 2, 1)[0]).toMatchObject({ date: 1, dow: 1 })
  })
  it('handles leap years', () => {
    expect(monthCells(2028, 1).filter((c) => c.inMonth)).toHaveLength(29)
  })
})

describe('layoutMonth', () => {
  it('stacks overlapping multi-day entries on separate lanes', () => {
    const a = item({ day: 3, end_day: 7, text: 'Trip' })
    const b = item({ day: 5, end_day: 9, text: 'Visit' })
    const c = item({ day: 10, end_day: 12, text: 'Course' })
    const { spans, lanesInWeek } = layoutMonth([a, b, c], 2027, 2)
    expect(spans.map((s) => [s.text, s.lane])).toEqual([['Trip', 0], ['Visit', 1], ['Course', 0]])
    // weeks of March 2027: 1–6, 7–13, 14–20, 21–27, 28–31
    expect(lanesInWeek).toEqual([2, 2, 0, 0, 0])
  })
  it('clamps a range that runs past the end of the month', () => {
    const { spans } = layoutMonth([item({ month: 1, day: 27, end_day: 31 })], 2027, 1)
    expect(spans[0]).toMatchObject({ day: 27, end_day: 28 })
  })
  it('puts single days under their date, untimed first, then by time', () => {
    const late = item({ day: 15, time: '18:00:00', text: 'late' })
    const early = item({ day: 15, time: '09:00:00', text: 'early' })
    const allDay = item({ day: 15, text: 'all day' })
    const { byDay, undated } = layoutMonth([late, early, allDay, item({ text: 'note' }), item({ month: 3, day: 15 })], 2027, 2)
    expect(byDay.get(15)!.map((i) => i.text)).toEqual(['all day', 'early', 'late'])
    expect(undated.map((i) => i.text)).toEqual(['note'])
    expect([...byDay.keys()]).toEqual([15])
  })
  it('ignores days that do not exist in the month', () => {
    const { byDay } = layoutMonth([item({ month: 1, day: 30 })], 2027, 1)
    expect(byDay.size).toBe(0)
  })
})

describe('fitDay', () => {
  it('shows everything when it fits', () => {
    expect(fitDay([1, 2, 3], 3)).toEqual({ shown: [1, 2, 3], rest: [] })
  })
  it('keeps a line for "+N more" when it does not', () => {
    expect(fitDay([1, 2, 3, 4], 3)).toEqual({ shown: [1, 2], rest: [3, 4] })
  })
})

describe('entriesOn', () => {
  it('includes multi-day entries covering the day, listed first', () => {
    const trip = item({ day: 3, end_day: 7, text: 'trip' })
    const dentist = item({ day: 5, time: '09:30:00', text: 'dentist' })
    expect(entriesOn([dentist, trip, item({ day: 8 })], 2, 5).map((i) => i.text)).toEqual(['trip', 'dentist'])
  })
})
