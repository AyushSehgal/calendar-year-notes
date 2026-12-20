import type { Color, Item } from './types'

export interface Quick {
  text: string
  day: number | null
  end_day: number | null
  color: Color
}

/**
 * Reads the quick-add shorthand typed into a month:
 *   "15th: Dentist"         -> day 15
 *   "22-25: Conference"     -> days 22 to 25
 * Everything else is kept as the note's text.
 */
export function quickParse(raw: string): Quick {
  let t = raw.trim()
  const out: Quick = { text: '', day: null, end_day: null, color: 'blue' }

  const d = t.match(/^(\d{1,2})(?:st|nd|rd|th)?(?:\s*[-–]\s*(\d{1,2})(?:st|nd|rd|th)?)?\s*[:.\-–]\s*/i)
  if (d && +d[1] >= 1 && +d[1] <= 31) {
    out.day = +d[1]
    if (d[2] && +d[2] > +d[1] && +d[2] <= 31) out.end_day = +d[2]
    t = t.slice(d[0].length)
  }

  out.text = t.trim() || raw.trim()
  return out
}

export function ordinal(n: number): string {
  const s = n % 100 > 10 && n % 100 < 14 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return n + s
}

/** Dated entries first by day, then undated ones in the order they were added. */
export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.day ?? 99) - (b.day ?? 99) || a.created_at.localeCompare(b.created_at))
}

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`

/** An "add to Google Calendar" link for a dated entry, or null. */
export function googleCalendarLink(year: number, pageName: string, i: Pick<Item, 'month' | 'day' | 'end_day' | 'time' | 'text'>): string | null {
  if (!i.day) return null
  let dates: string
  if (i.time) {
    const [h, mi] = i.time.split(':').map(Number)
    const start = new Date(year, i.month, i.day, h, mi)
    const end = new Date(start.getTime() + 3600e3)
    const f = (d: Date) => `${ymd(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`
    dates = `${f(start)}/${f(end)}`
  } else {
    dates = `${ymd(new Date(year, i.month, i.day))}/${ymd(new Date(year, i.month, (i.end_day ?? i.day) + 1))}`
  }
  const q = new URLSearchParams({ action: 'TEMPLATE', text: i.text, dates, details: `From ${pageName} ${year}` })
  try {
    q.set('ctz', Intl.DateTimeFormat().resolvedOptions().timeZone)
  } catch {
    /* no time zone available */
  }
  return 'https://calendar.google.com/calendar/render?' + q.toString()
}
