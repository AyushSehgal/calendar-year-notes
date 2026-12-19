import { useEffect, useState, type FormEvent } from 'react'
import { fetchInvites, fetchProfiles } from '../hooks/data'
import { supabase } from '../lib/supabase'
import type { Invite, Page, Profile, Role } from '../lib/types'

interface Props {
  page: Page
  me: string
  onClose: () => void
  onLeft: () => void
  onChanged: () => void
}

const ROLE_LABEL: Record<Role, string> = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' }

export function ShareDialog({ page, me, onClose, onLeft, onChanged }: Props) {
  const isOwner = page.owner_id === me
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [invites, setInvites] = useState<Invite[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('editor')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const memberIds = page.page_members.map((m) => m.user_id).join(',')
  useEffect(() => {
    void fetchProfiles(memberIds ? memberIds.split(',') : []).then(setProfiles)
    if (isOwner) void fetchInvites(page.id).then(setInvites)
  }, [memberIds, isOwner, page.id])

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setBusy(true)
    const { data, error } = await supabase.rpc('share_page', { p: page.id, invitee_email: email.trim(), new_role: role })
    setBusy(false)
    if (error) return setNote(error.message)
    setNote(
      data === 'added'
        ? `${email.trim()} can now open this page.`
        : data === 'self'
          ? 'That’s you.'
          : `Invite saved. ${email.trim()} will see this page the first time they sign in with that email.`,
    )
    setEmail('')
    onChanged()
    setInvites(await fetchInvites(page.id))
  }

  const changeRole = async (userId: string, r: Role) => {
    const { error } = await supabase.from('page_members').update({ role: r }).eq('page_id', page.id).eq('user_id', userId)
    if (error) setNote(error.message)
    onChanged()
  }
  const remove = async (userId: string) => {
    const { error } = await supabase.from('page_members').delete().eq('page_id', page.id).eq('user_id', userId)
    if (error) return setNote(error.message)
    if (userId === me) onLeft()
    else onChanged()
  }
  const cancelInvite = async (addr: string) => {
    await supabase.from('page_invites').delete().eq('page_id', page.id).eq('email', addr)
    setInvites(await fetchInvites(page.id))
  }

  const sorted = [...page.page_members].sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : 0))

  return (
    <div className="share">
      <h3>Who can see {page.name} {page.year}</h3>
      <ul className="people">
        {sorted.map((m) => {
          const p = profiles[m.user_id]
          const name = (m.user_id === me ? 'You' : p?.display_name) || p?.email || 'Someone'
          return (
            <li key={m.user_id}>
              <span>
                <b>{name}</b>
                {p?.email && m.user_id !== me && <small>{p.email}</small>}
              </span>
              {isOwner && m.role !== 'owner' ? (
                <>
                  <select aria-label={`Access for ${name}`} value={m.role} onChange={(e) => changeRole(m.user_id, e.target.value as Role)}>
                    <option value="editor">Can edit</option>
                    <option value="viewer">Can view</option>
                  </select>
                  <button className="btn" onClick={() => remove(m.user_id)}>Remove</button>
                </>
              ) : (
                <em>{ROLE_LABEL[m.role]}</em>
              )}
            </li>
          )
        })}
        {invites.map((i) => (
          <li key={i.email}>
            <span>
              <b>{i.email}</b>
              <small>Invited, hasn’t signed in yet · {ROLE_LABEL[i.role]}</small>
            </span>
            <button className="btn" onClick={() => cancelInvite(i.email)}>Cancel</button>
          </li>
        ))}
      </ul>

      {isOwner ? (
        <form onSubmit={invite} className="invite">
          <label>
            Invite by email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="off" />
          </label>
          <select aria-label="Access" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
          <button className="btn pri" disabled={busy}>Invite</button>
        </form>
      ) : (
        <button className="btn del" onClick={() => remove(me)}>Leave this page</button>
      )}
      {note && <p className="by" role="status">{note}</p>}
      <div className="acts">
        <span className="by">{page.page_members.length === 1 && !invites.length ? 'Private: only you can see this page.' : ''}</span>
        <button className="btn" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
