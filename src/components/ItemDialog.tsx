import { useState, type FormEvent } from 'react'
import { googleCalendarLink } from '../lib/parse'
import { COLORS, MONTHS, type Color, type Item, type ItemDraft } from '../lib/types'

interface Props {
  item: Item | null
  initial: ItemDraft
  year: number
  pageName: string
  canEdit: boolean
  addedBy: string | null
  onSave: (draft: ItemDraft) => void
  onDelete: () => void
  onClose: () => void
}

const num = (v: string) => (v === '' ? null : Number(v))

export function ItemDialog({ item, initial, year, pageName, canEdit, addedBy, onSave, onDelete, onClose }: Props) {
  const [f, setF] = useState({
    text: initial.text,
    month: String(initial.month),
    day: initial.day?.toString() ?? '',
    end_day: initial.end_day?.toString() ?? '',
    time: initial.time?.slice(0, 5) ?? '',
    value: initial.value ?? '',
    score: initial.score?.toString() ?? '',
    color: initial.color,
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.text.trim()) return
    const day = num(f.day)
    let end_day = num(f.end_day)
    if (end_day != null && (day == null || end_day <= day)) end_day = null
    onSave({
      text: f.text.trim(),
      month: Number(f.month),
      day,
      end_day,
      time: f.time || null,
      value: f.value.trim().toUpperCase() || null,
      score: num(f.score),
      color: f.color as Color,
    })
  }

  const gcal = item && googleCalendarLink(year, pageName, item)

  return (
    <form onSubmit={submit}>
      <h3>{item ? (canEdit ? 'Edit entry' : 'Entry') : `New entry in ${MONTHS[initial.month]}`}</h3>
      <fieldset disabled={!canEdit}>
        <label>
          What
          <input value={f.text} onChange={set('text')} required maxLength={500} autoComplete="off" autoFocus />
        </label>
        <div className="row">
          <label>
            Month
            <select value={f.month} onChange={set('month')}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Day
            <input type="number" min={1} max={31} inputMode="numeric" value={f.day} onChange={set('day')} />
          </label>
          <label>
            To day
            <input type="number" min={1} max={31} inputMode="numeric" value={f.end_day} onChange={set('end_day')} />
          </label>
          <label>
            Time
            <input type="time" value={f.time} onChange={set('time')} />
          </label>
        </div>
        <div className="row">
          <label>
            Value
            <input value={f.value} onChange={set('value')} placeholder="10M" maxLength={20} autoComplete="off" />
          </label>
          <label>
            Confidence /10
            <input type="number" min={0} max={10} inputMode="numeric" value={f.score} onChange={set('score')} />
          </label>
        </div>
        <div className="sw" role="radiogroup" aria-label="Colour">
          {COLORS.map(([c, l]) => (
            <label key={c} className={`c-${c}`}>
              <input type="radio" name="color" value={c} checked={f.color === c} onChange={set('color')} />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="acts">
        {gcal && (
          <a className="gcal" href={gcal} target="_blank" rel="noopener noreferrer">
            Add to Google Calendar ↗
          </a>
        )}
        {addedBy && <span className="by">Added by {addedBy}</span>}
      </div>
      <div className="acts">
        {item && canEdit && (
          <button type="button" className="btn del" onClick={onDelete}>
            Delete
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          {canEdit ? 'Cancel' : 'Close'}
        </button>
        {canEdit && <button className="btn pri">Save</button>}
      </div>
    </form>
  )
}
