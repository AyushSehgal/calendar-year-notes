import { describe, expect, it } from 'vitest'
import { formatValue, googleCalendarLink, ordinal, parseValue, quickParse, totals } from './parse'
import type { Item } from './types'

describe('quickParse', () => {
  it('reads a day', () => {
    expect(quickParse('15th: Trip to Lisbon')).toMatchObject({ day: 15, end_day: null, text: 'Trip to Lisbon', color: 'blue' })
  })
  it('reads a range', () => {
    expect(quickParse('22-25: Conference')).toMatchObject({ day: 22, end_day: 25, text: 'Conference' })
  })
  it('reads value and confidence', () => {
    expect(quickParse('Project Alpha (10M) 8/10')).toMatchObject({ text: 'Project Alpha', value: '10M', score: 8, color: 'red' })
  })
  it('leaves plain notes alone', () => {
    expect(quickParse('Pack boxes 3B')).toMatchObject({ text: 'Pack boxes 3B', day: null, value: null, score: null })
  })
  it('ignores impossible days', () => {
    expect(quickParse('45: something').day).toBeNull()
  })
})

describe('values', () => {
  it('parses and formats', () => {
    expect(parseValue('10M')).toBe(10_000_000)
    expect(parseValue('2.5k')).toBe(2500)
    expect(parseValue('abc')).toBeNull()
    expect(formatValue(114_000_000)).toBe('114M')
    expect(ordinal(11)).toBe('11th')
    expect(ordinal(22)).toBe('22nd')
  })
  it('weights totals by confidence', () => {
    const base = { day: null, end_day: null, time: null, color: 'red', created_by: null, created_at: '', page_id: 'p', month: 0 } as const
    const items: Item[] = [
      { ...base, id: '1', text: 'A', value: '10M', score: 8 },
      { ...base, id: '2', text: 'B', value: '30M', score: 5 },
    ]
    expect(totals(items)).toMatchObject({ value: 40e6, weighted: 23e6, tracked: 2 })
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
