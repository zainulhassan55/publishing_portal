'use client'

/**
 * "Cite this book" / "Cite this chapter": one panel with a tab per style and
 * reference-manager export, the citation text, and Copy and Download.
 *
 * Every format is built on the server (src/lib/books/citation.ts) and handed
 * in as strings, so the text is in the page's HTML and nothing is computed in
 * the browser except which one is showing.
 */

import { useEffect, useRef, useState } from 'react'
import { citationFormats, type CitationFormat } from '@/lib/citation'

/** Exports are file formats rather than prose, so they read best in a fixed-width face. */
const EXPORTS: CitationFormat[] = ['bibtex', 'ris', 'endnote']

const tabStyle = (active: boolean) =>
  ({
    border: `1px solid ${active ? 'var(--accent,#0C8375)' : 'var(--line,#DCE1E6)'}`,
    background: active ? 'var(--accent-tint,#F3F9F8)' : 'var(--surface,#fff)',
    color: active ? 'var(--accent-dark,#0A685C)' : 'var(--ink-2,#1F2A36)',
    fontWeight: active ? 600 : 400,
    borderRadius: 3,
    padding: '4px 10px',
    font: 'inherit',
    fontSize: 13,
    cursor: 'pointer',
  }) as const

const buttonStyle = {
  border: '1px solid var(--line-strong,#B9C1C9)',
  background: 'var(--surface,#fff)',
  color: 'var(--ink,#101B27)',
  borderRadius: 3,
  padding: '6px 12px',
  font: 'inherit',
  fontSize: 13,
  cursor: 'pointer',
} as const

export function CitePanel({ citations, filename }: { citations: Record<CitationFormat, string>; filename: string }) {
  const [format, setFormat] = useState<CitationFormat>('apa')
  const [copied, setCopied] = useState(false)
  const text = citations[format]
  const current = citationFormats.find((f) => f.id === format)!

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      /* clipboard unavailable — the text stays selectable below */
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = current.filename(filename)
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div role="tablist" aria-label="Citation style" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {citationFormats.map((f) => (
          <button key={f.id} role="tab" aria-selected={f.id === format} onClick={() => { setFormat(f.id); setCopied(false) }} style={tabStyle(f.id === format)}>
            {f.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        aria-label={`${current.label} citation`}
        style={{
          margin: 0,
          padding: '12px 14px',
          border: '1px solid var(--line,#DCE1E6)',
          borderRadius: 3,
          background: 'var(--surface-3,#FAFBFB)',
          fontSize: EXPORTS.includes(format) ? 13 : 14.5,
          lineHeight: 1.6,
          fontFamily: EXPORTS.includes(format) ? 'var(--font-mono)' : 'inherit',
          color: 'var(--ink-2,#1F2A36)',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          userSelect: 'all',
        }}
      >
        {text}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <button onClick={copy} style={buttonStyle}>
          {copied ? '✓ Copied' : 'Copy citation'}
        </button>
        <button onClick={download} style={buttonStyle}>
          Download .{current.filename(filename).split('.').pop()}
        </button>
      </div>
    </div>
  )
}

/**
 * "Cite this chapter ▼": the citation behind a button, opening the same
 * dropdown as "Cite this article" on the article page — underlined format
 * tabs, the citation, Copy, Download and Close. Used in tables of contents,
 * where an open panel per chapter would push the list apart.
 */
export function CiteMenu({ label, citations, filename }: { label: string; citations: Record<CitationFormat, string>; filename: string }) {
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState<CitationFormat>('apa')
  const [copied, setCopied] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = citationFormats.find((f) => f.id === format)!
  const text = citations[format]

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      /* clipboard unavailable — the text stays selectable */
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = current.filename(filename)
    a.click()
    URL.revokeObjectURL(url)
  }

  const secondary = { border: '1px solid var(--line-strong,#B9C1C9)', background: 'var(--surface,#fff)', borderRadius: 3, padding: '8px 12px', font: 'inherit', fontSize: 13, cursor: 'pointer' } as const

  return (
    <div ref={ref} style={{ position: 'relative', alignSelf: 'flex-start' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 10, border: '1px solid var(--line-strong,#B9C1C9)', background: 'var(--surface,#fff)', color: 'var(--ink,#101B27)', padding: '6px 12px', borderRadius: 3, font: 'inherit', fontSize: 13.5, fontWeight: 500, cursor: 'pointer' }}
      >
        {label}
        <span aria-hidden="true" style={{ fontSize: 10, color: 'var(--muted,#505C68)' }}>▼</span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={label}
          style={{ position: 'absolute', left: 0, top: 'calc(100% + 4px)', width: 'min(440px, calc(100vw - 32px))', background: 'var(--surface,#fff)', border: '1px solid var(--line-strong,#B9C1C9)', borderRadius: 3, boxShadow: '0 8px 24px rgba(16,27,39,.12)', zIndex: 20, padding: 14 }}
        >
          <div role="tablist" aria-label="Citation style" style={{ display: 'flex', flexWrap: 'wrap', gap: 2, borderBottom: '1px solid var(--line,#DCE1E6)', marginBottom: 10 }}>
            {citationFormats.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={format === f.id}
                onClick={() => { setFormat(f.id); setCopied(false) }}
                style={{ border: 0, background: 'none', padding: '6px 8px', font: 'inherit', fontSize: 13, cursor: 'pointer', fontWeight: format === f.id ? 600 : 400, borderBottom: `2px solid ${format === f.id ? 'var(--accent,#0C8375)' : 'transparent'}`, color: 'var(--ink,#101B27)' }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <pre style={{ margin: 0, maxHeight: 180, overflow: 'auto', background: 'var(--surface-2,#F5F6F7)', padding: 10, borderRadius: 2, fontFamily: 'var(--font-mono)', fontSize: 11, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{text}</pre>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={copy} style={{ flex: 1, border: 0, background: 'var(--accent-dark,#0A685C)', color: '#fff', borderRadius: 3, padding: 8, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
              {copied ? 'Copied to clipboard' : 'Copy citation'}
            </button>
            <button onClick={download} style={secondary}>Download</button>
            <button onClick={() => setOpen(false)} style={secondary}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
