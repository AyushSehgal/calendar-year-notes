import { useEffect, useMemo, useState } from 'react'
import { Board } from './components/Board'
import { DayDialog } from './components/DayDialog'
import { ItemDialog } from './components/ItemDialog'
import { Modal } from './components/Modal'
import { MonthView } from './components/MonthView'
import { PrintDialog, PrintSheets, type PrintJob } from './components/Print'
import { PageDialog } from './components/PageDialog'
import { ShareDialog } from './components/ShareDialog'
import { SignIn } from './components/SignIn'
import { fetchProfiles, useItems, usePages, useSession } from './hooks/data'
import { quickParse } from './lib/parse'
import { configured, supabase } from './lib/supabase'
import type { Item, ItemDraft, Page } from './lib/types'

const LOCK = (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z" />
  </svg>
)
const PEOPLE = (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="5" r="2.5" />
    <circle cx="11.5" cy="5.5" r="2" />
    <path d="M0 14c0-3 2.2-5 5-5s5 2 5 5zM10.5 14c0-1.6-.5-3-1.4-4 .7-.4 1.5-.6 2.4-.6 2.5 0 4.5 1.8 4.5 4.6z" />
  </svg>
)

type ItemEdit = { item: Item | null; initial: ItemDraft } | null
type PageEdit = { page: Page | null } | null
type View = 'year' | 'month'

const savedView = (): View => (localStorage.getItem('yp:view') === 'month' ? 'month' : 'year')

const blankDraft = (month: number): ItemDraft => ({ month, text: '', day: null, end_day: null, time: null, color: 'blue' })

export default function App() {
  const { session, ready } = useSession()
  if (!configured) return <Setup />
  if (!ready) return <main className="signin"><p>Loading…</p></main>
  if (!session) return <SignIn />
  return <Planner userId={session.user.id} email={session.user.email ?? ''} />
}

function Planner({ userId, email }: { userId: string; email: string }) {
  const { pages, loading: pagesLoading, error: pagesError, reload } = usePages(userId)
  const [hash, setHash] = useState(() => location.hash.slice(1))
  const current = useMemo(() => pages.find((p) => p.id === hash) ?? pages[0], [pages, hash])
  const { items, loading, error, patchLocal } = useItems(current?.id)
  const [msg, setMsg] = useState('')
  const [itemEdit, setItemEdit] = useState<ItemEdit>(null)
  const [pageEdit, setPageEdit] = useState<PageEdit>(null)
  const [sharing, setSharing] = useState(false)
  const [addedBy, setAddedBy] = useState<string | null>(null)
  const [view, setView] = useState<View>(savedView)
  const [month, setMonth] = useState(() => new Date().getMonth())
  const [dayOpen, setDayOpen] = useState<number | null>(null)
  const [printOpen, setPrintOpen] = useState(false)
  const [printJob, setPrintJob] = useState<PrintJob | null>(null)

  useEffect(() => localStorage.setItem('yp:view', view), [view])
  // a page for another year opens on January; this year's pages open on this month
  useEffect(() => {
    if (current) setMonth(current.year === new Date().getFullYear() ? new Date().getMonth() : 0)
  }, [current?.id, current?.year]) // eslint-disable-line react-hooks/exhaustive-deps
  // render the sheets, wait for fonts, print, then take them away again
  useEffect(() => {
    if (!printJob) return
    let live = true
    const done = () => setPrintJob(null)
    addEventListener('afterprint', done)
    void document.fonts.ready.then(() => requestAnimationFrame(() => live && print()))
    return () => {
      live = false
      removeEventListener('afterprint', done)
    }
  }, [printJob])

  useEffect(() => {
    const on = () => setHash(location.hash.slice(1))
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    if (current && location.hash.slice(1) !== current.id) history.replaceState(null, '', '#' + current.id)
    document.title = current ? `${current.name} ${current.year}` : 'Year pages'
  }, [current])

  const myRole = current?.page_members.find((m) => m.user_id === userId)?.role
  const canEdit = myRole === 'owner' || myRole === 'editor'
  const isOwner = current?.owner_id === userId
  const isPrivate = current ? current.page_members.length <= 1 : false
  const dated = items.filter((i) => i.day).length

  const fail = (e: { message: string } | null) => {
    if (e) setMsg('That didn’t save: ' + e.message)
    return !!e
  }

  async function addItem(draft: ItemDraft) {
    if (!current) return
    const { data, error } = await supabase.from('items').insert({ ...draft, page_id: current.id, created_by: userId }).select().single()
    if (!fail(error) && data) patchLocal((cur) => (cur.some((i) => i.id === data.id) ? cur : [...cur, data as Item]))
  }
  async function updateItem(id: string, draft: ItemDraft) {
    const { data, error } = await supabase.from('items').update(draft).eq('id', id).select().single()
    if (!fail(error) && data) patchLocal((cur) => cur.map((i) => (i.id === id ? (data as Item) : i)))
  }
  async function deleteItem(id: string) {
    const { error } = await supabase.from('items').delete().eq('id', id)
    if (!fail(error)) patchLocal((cur) => cur.filter((i) => i.id !== id))
  }

  function quickAdd(month: number, text: string) {
    const q = quickParse(text)
    void addItem({ ...blankDraft(month), ...q })
  }
  function openMore(month: number, text: string) {
    setAddedBy(null)
    setItemEdit({ item: null, initial: text ? { ...blankDraft(month), ...quickParse(text) } : blankDraft(month) })
  }
  function openDayEntry(day: number, text = '') {
    setDayOpen(null)
    setAddedBy(null)
    setItemEdit({ item: null, initial: { ...blankDraft(month), text, day } })
  }
  function openItem(item: Item) {
    setDayOpen(null)
    setAddedBy(null)
    setItemEdit({ item, initial: item })
    if (item.created_by && !isPrivate)
      void fetchProfiles([item.created_by]).then((p) => {
        const who = p[item.created_by!]
        setAddedBy(item.created_by === userId ? 'you' : who?.display_name || who?.email || null)
      })
  }

  async function savePage(name: string, year: number) {
    const editing = pageEdit?.page
    setPageEdit(null)
    if (editing) {
      fail((await supabase.from('pages').update({ name, year }).eq('id', editing.id)).error)
    } else {
      const { data, error } = await supabase.from('pages').insert({ name, year, owner_id: userId }).select('id').single()
      if (!fail(error) && data) location.hash = data.id
    }
    await reload()
  }
  async function deletePage() {
    const p = pageEdit?.page
    setPageEdit(null)
    if (!p) return
    if (!fail((await supabase.from('pages').delete().eq('id', p.id)).error)) {
      history.replaceState(null, '', ' ')
      setHash('')
      await reload()
    }
  }

  return (
    <>
      <header>
        <div className="wrap top">
          <span className="brand">Year pages</span>
          {current && (
            <button className="ghost" onClick={() => setSharing(true)}>
              {isOwner ? 'Share' : 'People'}
            </button>
          )}
          {current && (
            <button className="ghost" onClick={() => setPrintOpen(true)}>
              Print
            </button>
          )}
          {current && canEdit && (
            <button className="ghost" onClick={() => setPageEdit({ page: current })}>
              Settings
            </button>
          )}
          <button className="ghost" onClick={() => supabase.auth.signOut()} title={email}>
            Sign out
          </button>
        </div>
        <nav className="wrap tabs scroll" aria-label="Pages">
          {pages.map((p) => (
            <a key={p.id} className="tab" href={'#' + p.id} aria-current={p.id === current?.id ? 'page' : undefined}>
              {p.page_members.length <= 1 && LOCK}
              {p.name} {p.year}
            </a>
          ))}
          <button className="tab add" onClick={() => setPageEdit({ page: null })}>
            + New page
          </button>
        </nav>
      </header>

      <section className="wrap head">
        <div>
          <h1 className="display">
            {current ? (
              <>
                {current.name} <span>{current.year}</span>
              </>
            ) : pagesLoading ? (
              'Loading…'
            ) : (
              'No pages yet'
            )}
          </h1>
          {current && (
            <div className="pill">
              {isPrivate ? <>{LOCK}Private, only you can see this page</> : <>{PEOPLE}Shared with {current.page_members.length - 1} {current.page_members.length === 2 ? 'person' : 'people'}{myRole === 'viewer' ? ' · you can view' : ''}</>}
            </div>
          )}
        </div>
        {current && (
          <div className="stats">
            <div className="stat"><b>{items.length}</b><span>entries</span></div>
            <div className="stat"><b>{dated}</b><span>dated</span></div>
          </div>
        )}
      </section>

      <div className="wrap">
        {(msg || pagesError || error) && (
          <p className="note" role="status" onClick={() => setMsg('')}>
            {msg || pagesError || error}
          </p>
        )}
        {!pagesLoading && !pages.length && <p className="note">Create your first page with + New page. Pages start private; use Share to invite people.</p>}
      </div>

      {current && (
        <main className="wrap">
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={view === 'year'} onClick={() => setView('year')}>Year</button>
            <button aria-pressed={view === 'month'} onClick={() => setView('month')}>Month</button>
          </div>
          {view === 'year' ? (
            <>
              <Board items={items} year={current.year} loading={loading} canEdit={canEdit} onQuickAdd={quickAdd} onOpen={openItem} onMore={openMore} />
              {canEdit && (
                <p className="hint">
                  Quick add reads shorthand: <b>15th: Dentist</b> sets the day, <b>22-25: Conference</b> a range. Tap a line to edit it, add a time or send it to Google Calendar.
                </p>
              )}
            </>
          ) : (
            <MonthView items={items} year={current.year} month={month} loading={loading} onMonth={setMonth} onOpen={openItem} onDay={setDayOpen} />
          )}
        </main>
      )}

      <Modal open={!!itemEdit} onClose={() => setItemEdit(null)} label="Entry">
        {itemEdit && current && (
          <ItemDialog
            key={itemEdit.item?.id ?? 'new'}
            item={itemEdit.item}
            initial={itemEdit.initial}
            year={current.year}
            pageName={current.name}
            canEdit={canEdit}
            addedBy={addedBy}
            onClose={() => setItemEdit(null)}
            onSave={(d) => {
              const it = itemEdit.item
              setItemEdit(null)
              void (it ? updateItem(it.id, d) : addItem(d))
            }}
            onDelete={() => {
              const it = itemEdit.item
              setItemEdit(null)
              if (it) void deleteItem(it.id)
            }}
          />
        )}
      </Modal>

      <Modal open={!!pageEdit} onClose={() => setPageEdit(null)} label="Page">
        {pageEdit && <PageDialog page={pageEdit.page} isOwner={!pageEdit.page || pageEdit.page.owner_id === userId} onSave={savePage} onDelete={deletePage} onClose={() => setPageEdit(null)} />}
      </Modal>

      <Modal open={dayOpen != null} onClose={() => setDayOpen(null)} label="Day">
        {dayOpen != null && current && (
          <DayDialog
            key={dayOpen}
            items={items}
            year={current.year}
            month={month}
            day={dayOpen}
            canEdit={canEdit}
            onOpen={openItem}
            onAdd={(text) => void addItem({ ...blankDraft(month), text, day: dayOpen })}
            onMore={() => openDayEntry(dayOpen)}
            onClose={() => setDayOpen(null)}
          />
        )}
      </Modal>

      <Modal open={printOpen} onClose={() => setPrintOpen(false)} label="Print">
        {printOpen && current && (
          <PrintDialog
            pageName={current.name}
            year={current.year}
            month={month}
            onClose={() => setPrintOpen(false)}
            onPrint={(job) => {
              setPrintOpen(false)
              setPrintJob(job)
            }}
          />
        )}
      </Modal>
      {printJob && current && <PrintSheets job={printJob} items={items} pageName={current.name} year={current.year} />}

      <Modal open={sharing} onClose={() => setSharing(false)} label="Sharing">
        {sharing && current && (
          <ShareDialog
            page={current}
            me={userId}
            onClose={() => setSharing(false)}
            onChanged={() => void reload()}
            onLeft={() => {
              setSharing(false)
              history.replaceState(null, '', ' ')
              setHash('')
              void reload()
            }}
          />
        )}
      </Modal>
    </>
  )
}

function Setup() {
  return (
    <main className="signin">
      <h1 className="display">Year pages</h1>
      <p>
        Almost there. Copy <code>.env.example</code> to <code>.env.local</code> and fill in <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> from your Supabase project, then restart <code>npm run dev</code>. See the README for the full setup.
      </p>
    </main>
  )
}
