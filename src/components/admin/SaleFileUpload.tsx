'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { CSRF_HEADER } from '@/lib/auth/csrf'

/**
 * Upload (or replace) the PDF one shop item delivers. The browser PUTs the file
 * straight to storage with a short-lived signed URL, then asks the portal to
 * check it and put it in place (/api/admin/sale-files).
 */
export function SaleFileUpload({ itemId, present, csrfToken }: { itemId: string; present: boolean; csrfToken: string }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<{ busy: boolean; error: string; done: string }>({ busy: false, error: '', done: '' })

  const call = async (action: 'sign' | 'finish') => {
    const res = await fetch('/api/admin/sale-files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: csrfToken },
      body: JSON.stringify({ action, itemId }),
    })
    const data = (await res.json().catch(() => ({}))) as { url?: string; size?: number; message?: string; errors?: { message: string }[] }
    if (!res.ok) throw new Error(data.errors?.[0]?.message || data.message || `The portal answered ${res.status}.`)
    return data
  }

  const upload = async (file: File) => {
    if (file.type && file.type !== 'application/pdf') return setState({ busy: false, error: 'Choose a PDF file.', done: '' })
    setState({ busy: true, error: '', done: '' })
    try {
      const { url } = await call('sign')
      const put = await fetch(url!, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: file })
      if (!put.ok) throw new Error(`Storage refused the upload (${put.status}).`)
      await call('finish')
      setState({ busy: false, error: '', done: `Uploaded ${file.name}` })
      router.refresh()
    } catch (e) {
      setState({ busy: false, error: e instanceof Error ? e.message : 'Upload failed.', done: '' })
    } finally {
      if (input.current) input.current.value = ''
    }
  }

  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <button
        type="button"
        disabled={state.busy}
        onClick={() => input.current?.click()}
        style={{ border: '1px solid var(--accent,#0C8375)', background: present ? 'var(--surface,#fff)' : 'var(--accent,#0C8375)', color: present ? 'var(--accent-dark,#0A685C)' : '#fff', padding: '6px 12px', borderRadius: 3, fontSize: 13.5, fontWeight: 600, cursor: state.busy ? 'wait' : 'pointer' }}
      >
        {state.busy ? 'Uploading…' : present ? 'Replace PDF' : 'Upload PDF'}
      </button>
      {state.error ? <span role="alert" style={{ fontSize: 12.5, color: '#7f1d1d' }}>{state.error}</span> : null}
      {state.done ? <span role="status" style={{ fontSize: 12.5, color: '#14532d' }}>{state.done}</span> : null}
    </span>
  )
}
