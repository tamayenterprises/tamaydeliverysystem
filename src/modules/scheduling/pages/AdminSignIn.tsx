import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase, supabaseConfiguration } from '../../../services/supabase/client'

const fieldClass =
  'mt-1.5 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#12233d] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-[#35558f] focus:ring-2 focus:ring-[#35558f]/15'

export function AdminSignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setSubmitting(true)
    setError(null)
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (signInError) setError(signInError.message)
    setSubmitting(false)
  }

  return (
    <main className="min-h-screen bg-[#f4f6f9]">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#35558f]">Tamay operations</p>
        <h1 className="mt-2 font-[Georgia] text-3xl text-[#102342]">Sign in</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Sign in to set the delivery hours customers can request and pay for.
        </p>
        {!supabaseConfiguration.isComplete ? (
          <p role="alert" className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Scheduling is not connected yet.
          </p>
        ) : (
          <form onSubmit={(event) => void signIn(event)} className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <label className="block text-xs font-semibold text-slate-700 sm:text-sm">
              Email
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={fieldClass}
                required
              />
            </label>
            <label className="mt-4 block text-xs font-semibold text-slate-700 sm:text-sm">
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={fieldClass}
                required
              />
            </label>
            {error && (
              <p role="alert" className="mt-4 text-sm font-medium text-rose-700">{error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[#102342] px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
