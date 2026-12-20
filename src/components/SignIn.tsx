import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function SignIn() {
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')

  const google = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
    if (error) setNote(error.message)
  }

  const magic = async (e: FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin } })
    setNote(error ? error.message : `Check ${email.trim()} for a sign-in link.`)
  }

  return (
    <main className="signin">
      <h1 className="display">Year pages</h1>
      <p>A whole year on one screen. A notepad for every month, shared with the people who need it.</p>
      <button className="btn pri big" onClick={google}>Continue with Google</button>
      <form onSubmit={magic}>
        <label>
          Or get a sign-in link by email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </label>
        <button className="btn">Email me a link</button>
      </form>
      {note && <p className="by" role="status">{note}</p>}
    </main>
  )
}
