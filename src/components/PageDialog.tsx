import { useState, type FormEvent } from 'react'
import type { Page } from '../lib/types'

interface Props {
  page: Page | null
  isOwner: boolean
  onSave: (name: string, year: number) => void
  onDelete: () => void
  onClose: () => void
}

export function PageDialog({ page, isOwner, onSave, onDelete, onClose }: Props) {
  const now = new Date()
  const [name, setName] = useState(page?.name ?? '')
  const [year, setYear] = useState(String(page?.year ?? (now.getMonth() > 9 ? now.getFullYear() + 1 : now.getFullYear())))
  const [armed, setArmed] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) onSave(name.trim(), Number(year) || now.getFullYear())
  }

  return (
    <form onSubmit={submit}>
      <h3>{page ? 'Page settings' : 'New page'}</h3>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Home" maxLength={80} required autoFocus autoComplete="off" />
      </label>
      <label>
        Year
        <input type="number" min={1900} max={2200} inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
      </label>
      {!page && <p className="by">New pages are private. Use Share to invite people.</p>}
      <div className="acts">
        {page && isOwner && (
          <button type="button" className="btn del" onClick={() => (armed ? onDelete() : setArmed(true))}>
            {armed ? 'Tap again to delete everything on it' : 'Delete page'}
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn pri">{page ? 'Save' : 'Create'}</button>
      </div>
    </form>
  )
}
