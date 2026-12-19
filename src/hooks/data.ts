import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Invite, Item, Page, Profile } from '../lib/types'

/** The signed-in session, kept current. Pending invites are claimed on sign-in. */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_IN') void supabase.rpc('claim_my_invites')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return { session, ready }
}

/** Pages the user belongs to, with members, refreshed live. */
export function usePages(userId: string | undefined) {
  const [pages, setPages] = useState<Page[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const load = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase
      .from('pages')
      .select('id, name, year, owner_id, created_at, page_members(user_id, role)')
      .order('year')
      .order('created_at')
    if (error) setError(error.message)
    else {
      setPages((data ?? []) as Page[])
      setError(null)
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    void supabase.rpc('claim_my_invites').then(() => load())
    const soon = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(load, 300)
    }
    const ch = supabase
      .channel('pages-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pages' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'page_members' }, soon)
      .subscribe()
    return () => {
      window.clearTimeout(timer.current)
      void supabase.removeChannel(ch)
    }
  }, [userId, load])

  return { pages, loading, error, reload: load }
}

/** Entries on one page, refreshed live. */
export function useItems(pageId: string | undefined) {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!pageId) {
      setItems([])
      return
    }
    let live = true
    setLoading(true)
    setItems([])
    supabase
      .from('items')
      .select('*')
      .eq('page_id', pageId)
      .then(({ data, error }) => {
        if (!live) return
        if (error) setError(error.message)
        else {
          setItems((data ?? []) as Item[])
          setError(null)
        }
        setLoading(false)
      })

    const upsert = (row: Item) =>
      setItems((cur) => (cur.some((i) => i.id === row.id) ? cur.map((i) => (i.id === row.id ? row : i)) : [...cur, row]))
    const ch = supabase
      .channel('items-' + pageId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'items', filter: `page_id=eq.${pageId}` }, (p) => upsert(p.new as Item))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'items', filter: `page_id=eq.${pageId}` }, (p) => {
        const row = p.new as Item
        if (row.page_id === pageId) upsert(row)
      })
      // Delete events can't be filtered by column, so drop by id.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'items' }, (p) => {
        const id = (p.old as { id?: string }).id
        if (id) setItems((cur) => cur.filter((i) => i.id !== id))
      })
      .subscribe()

    return () => {
      live = false
      void supabase.removeChannel(ch)
    }
  }, [pageId])

  /** Apply a change locally right away (the live update confirms it). */
  const patchLocal = useCallback((fn: (cur: Item[]) => Item[]) => setItems(fn), [])

  return { items, loading, error, patchLocal }
}

/** Names for the people on a page. */
export async function fetchProfiles(ids: string[]): Promise<Record<string, Profile>> {
  if (!ids.length) return {}
  const { data } = await supabase.from('profiles').select('id, email, display_name, avatar_url').in('id', ids)
  return Object.fromEntries((data ?? []).map((p) => [p.id, p as Profile]))
}

export async function fetchInvites(pageId: string): Promise<Invite[]> {
  const { data } = await supabase.from('page_invites').select('page_id, email, role').eq('page_id', pageId)
  return (data ?? []) as Invite[]
}
