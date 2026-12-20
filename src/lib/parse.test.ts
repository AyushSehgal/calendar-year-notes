import { describe, expect, it } from 'vitest'
import { googleCalendarLink, ordinal, quickParse, sortItems } from './parse'
import type { Item } from './types'

describe('quickParse', () => {
  it('reads a day', () => {
    expect(quickParse('15th: Trip to Lisbon')).toMatchObject({ day: 15, end_day: null, text: 'Trip to Lisbon', color: 'blue' })
  })
  it('reads a range', () => {
    expect(quickParse('22-25: Conference')).toMatchObject({ day: 22, end_day: 25, text: 'Conference' })
  })
  it('keeps everything after the date as plain text', () => {
    expect(quickParse('Project Alpha (10M) 8/10')).toEqual({ text: 'Project Alpha (10M) 8/10', day: null, end_day: null, color: 'blue' })
    expect(quickParse('3rd: Budget (2.5k) 5/10')).toEqual({ text: 'Budget (2.5k) 5/10', day: 3, end_day: null, color: 'blue' })
  })
  it('leaves plain notes alone', () => {
    expect(quickParse('Pack boxes 3B')).toMatchObject({ text: 'Pack boxes 3B', day: null })
  })
  it('ignores impossible days', () => {
    expect(quickParse('45: something').day).toBeNull()
  })
})

describe('helpers', () => {
  it('writes ordinals', () => {
    expect(ordinal(1)).toBe('1st')
    expect(ordinal(11)).toBe('11th')
    expect(ordinal(22)).toBe('22nd')
  })
  it('sorts dated entries by day, then undated ones in the order added', () => {
    const base = { end_day: null, time: null, color: 'blue', created_by: null, page_id: 'p', month: 0 } as const
    const items: Item[] = [
      { ...base, id: 'a', day: null, text: 'later note', created_at: '2027-01-02' },
      { ...base, id: 'b', day: 20, text: 'twentieth', created_at: '2027-01-03' },
      { ...base, id: 'c', day: null, text: 'first note', created_at: '2027-01-01' },
      { ...base, id: 'd', day: 5, text: 'fifth', created_at: '2027-01-04' },
    ]
    expect(sortItems(items).map((i) => i.id)).toEqual(['d', 'b', 'c', 'a'])
  })
})

describe('googleCalendarLink', () => {
  it('makes an all-day range with an exclusive end', () => {
    const url = googleCalendarLink(2027, 'Example', { month: 10, day: 22, end_day: 25, time: null, text: 'Conference' })!
    expect(new URL(url).searchParams.get('dates')).toBe('20271122/20271126')
  })
  it('makes a one-hour timed event', () => {
    const url = googleCalendarLink(2027, 'Example', { month: 4, day: 15, end_day: null, time: '14:30', text: 'Dentist' })!
    expect(new URL(url).searchParams.get('dates')).toBe('20270515T143000/20270515T153000')
  })
  it('skips undated entries', () => {
    expect(googleCalendarLink(2027, 'Example', { month: 0, day: null, end_day: null, time: null, text: 'x' })).toBeNull()
  })
})
