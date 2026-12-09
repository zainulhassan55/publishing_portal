'use client'

/**
 * "Cite this book" / "Cite this chapter": one panel with a tab per style and
 * reference-manager export, the citation text, and Copy and Download.
 *
 * Every format is built on the server (src/lib/books/citation.ts) and handed
 * in as strings, so the text is in the page's HTML and nothing is computed in
 * the browser except which one is showing.
 */

import { useState } from 'react'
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
