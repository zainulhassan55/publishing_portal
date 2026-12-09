'use client'

/**
 * "My journals" on the profile page: the journals a member belongs to, and
 * ticking more after registration.
 *
 * Saved immediately through /api/profile/journals rather than with the page's
 * Save bar, because it changes roles in the editorial system rather than
 * portal preferences, and a member should see at once whether it took. Roles
 * already held render ticked and locked: the portal only joins, it never
 * leaves (see src/lib/auth/ojs-roles.ts).
 */

import { useEffect, useState } from 'react'
import { useSession } from '@/components/auth/SessionProvider'

type Role = { field: string; role: 'reader' | 'author' | 'reviewer'; label: string; held: boolean }
type Journal = { name: string; roles: Role[] }

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; journals: Journal[] }

const errorMessage = async (res: Response, fallback: string) => {
  try {
    const json = (await res.json()) as { message?: string }
    return json.message || fallback
  } catch {
    return fallback
  }
}

export function ProfileJournals() {
  const { refresh } = useSession()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [picked, setPicked] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch('/api/profile/journals', { cache: 'no-store' })
        if (cancelled) return
        if (res.ok) setState({ kind: 'ready', journals: ((await res.json()) as { journals: Journal[] }).journals })
        else setState({ kind: 'error', message: await errorMessage(res, 'Your journals could not be loaded.') })
      } catch {
        if (!cancelled) setState({ kind: 'error', message: 'Your journals could not be loaded.' })
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = (field: string) => {
    setNotice(null)
    setPicked((p) => (p.includes(field) ? p.filter((x) => x !== field) : p.concat(field)))
  }

  const join = async () => {
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/profile/journals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ add: picked }),
      })
      if (res.ok) {
        const json = (await res.json()) as { journals: Journal[]; confirmed: boolean }
        setState({ kind: 'ready', journals: json.journals })
        setPicked([])
        setNotice(
          json.confirmed
            ? { ok: true, text: '✓ Saved. Editors of those journals can now find you.' }
            : { ok: true, text: 'Saved. It may take a minute to show here — reload the page to check.' },
        )
        refresh()
      } else {
        if (res.status === 401) refresh()
        setNotice({ ok: false, text: await errorMessage(res, 'Your journals could not be updated. Try again in a moment.') })
      }
    } catch {
      setNotice({ ok: false, text: 'Your journals could not be updated. Try again in a moment.' })
    }
    setSaving(false)
  }

  const member = (j: Journal) => j.roles.some((r) => r.held)

  return (
    <section id="journals" style={{ scrollMarginTop: 20, background: 'var(--surface,#fff)', border: '1px solid var(--line,#DCE1E6)', borderRadius: 3 }}>
      <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--line,#DCE1E6)' }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: 'var(--ink,#101B27)' }}>My journals</h2>
        <span style={{ fontSize: 13, color: 'var(--muted,#505C68)' }}>Join further journals with the same account. Tick a role and choose Join.</span>
      </div>
      <div style={{ padding: '16px 24px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {state.kind === 'loading' ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted,#505C68)' }}>Loading your journals…</p>
        ) : state.kind === 'error' ? (
          <p role="alert" style={{ margin: 0, fontSize: 14, color: '#A52A2A' }}>{state.message}</p>
        ) : state.journals.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted,#505C68)' }}>No journals are open for self-registration at the moment.</p>
        ) : (
          <>
            {state.journals.map((j) => (
              <fieldset key={j.name} style={{ margin: 0, padding: '12px 14px', border: '1px solid var(--line,#DCE1E6)', borderRadius: 3, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 20px' }}>
                <legend style={{ padding: '0 6px', fontSize: 14, fontWeight: 600, color: 'var(--ink,#101B27)' }}>
                  {j.name}
                  {member(j) ? <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 500, color: '#1E6B3A' }}>Member</span> : null}
                </legend>
                {j.roles.map((r) => (
                  <label key={r.field} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: r.held ? 'var(--muted,#505C68)' : 'var(--ink-2,#1F2A36)', cursor: r.held ? 'default' : 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={r.held || picked.includes(r.field)}
                      disabled={r.held || saving}
                      onChange={() => toggle(r.field)}
                      style={{ accentColor: 'var(--accent,#1D5DA8)' }}
                    />
                    {r.label}
                  </label>
                ))}
              </fieldset>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <button
                onClick={join}
                disabled={picked.length === 0 || saving}
                style={{ border: 0, background: picked.length && !saving ? 'var(--accent-dark,#0A685C)' : '#8C98A4', color: '#fff', borderRadius: 3, padding: '10px 16px', font: 'inherit', fontSize: 14, fontWeight: 500, cursor: picked.length && !saving ? 'pointer' : 'default' }}
              >
                {saving ? 'Joining…' : picked.length > 1 ? `Join (${picked.length} roles)` : 'Join'}
              </button>
              {notice ? (
                <span role="status" style={{ fontSize: 13, color: notice.ok ? '#1E6B3A' : '#A52A2A' }}>{notice.text}</span>
              ) : null}
            </div>
            <span style={{ fontSize: 12, color: 'var(--muted,#505C68)' }}>
              Roles you already hold are locked here. To leave a journal or give up a role, contact that journal&apos;s editorial office.
            </span>
          </>
        )}
      </div>
    </section>
  )
}
