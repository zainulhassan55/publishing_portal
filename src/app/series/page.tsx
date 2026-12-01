import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { series, seriesPageHref, visibleVolumes, volumeByLine, volumeDateLine, volumeNamesLine, volumesLabel } from '@/data/registry'
import type { Series, SeriesVolume } from '@/types/publishing'
import { subjects } from '@/data/subjects'
import { withSharing } from '@/lib/metadata'

export const metadata: Metadata = withSharing({
  title: 'Book series',
  description:
    'Peer-reviewed book series from NextGenIQ Press publishing research monographs, edited volumes and conference proceedings as e-books, with open access and subscription options.',
  alternates: { canonical: '/series' },
})

type Entry = { s: Series; v: SeriesVolume }
const all: Entry[] = series.flatMap((s) => visibleVolumes(s).map((v) => ({ s, v })))

// The two strips at the top of the page: published volumes, newest first (publishedDate
// is e.g. "November 30, 2026"), then forthcoming ones, soonest first (expectedDate is
// "Month YYYY").
const published = all.filter(({ v }) => v.publishedDate).sort((a, b) => Date.parse(b.v.publishedDate!) - Date.parse(a.v.publishedDate!))
const forthcoming = all
  .filter(({ v }) => !v.publishedDate)
  .sort((a, b) => Date.parse(`1 ${a.v.expectedDate}`) - Date.parse(`1 ${b.v.expectedDate}`))

/** The first ~240 characters of a volume's description, cut at a word, for the hover preview. */
const excerpt = (text: string | undefined, max = 240) => {
  if (!text) return ''
  if (text.length <= max) return text
  return `${text.slice(0, text.lastIndexOf(' ', max)).replace(/[,;:.]$/, '')}…`
}

/** A titled strip of volume cards with covers; nothing when the list is empty. */
function VolumeStrip({ id, title, volumes }: { id: string; title: string; volumes: Entry[] }) {
  if (!volumes.length) return null
  return (
    <section aria-labelledby={id} style={{ padding: '32px 0 36px', borderBottom: '1px solid var(--line,#DCE1E6)' }}>
      <h2 id={id} style={{ margin: '0 0 22px', fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 600, color: 'var(--ink,#101B27)' }}>
        {title}
      </h2>
      <ul className="fc-grid" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '32px 28px' }}>
        {volumes.map(({ s, v }) => {
          const href = `/series/${s.slug}/volumes/${v.slug}`
          return (
            <li key={`${s.slug}/${v.slug}`} className="fc-card" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <Link
                href={href}
                tabIndex={-1}
                aria-hidden="true"
                className="fc-cover"
                style={{ position: 'relative', display: 'block', aspectRatio: '2 / 3', borderRadius: 3, overflow: 'hidden', background: 'var(--brand,#0F2B46)', boxShadow: '0 8px 22px rgba(16,27,39,.18)', marginBottom: 6 }}
              >
                {v.cover && <Image src={v.cover} alt="" fill sizes="(max-width:760px) 45vw, 300px" style={{ objectFit: 'cover' }} />}
                {/* Brief preview shown over the cover on hover (pointer devices only). */}
                <span className="fc-peek">
                  <span style={{ fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: '#F2C14E', fontWeight: 600 }}>
                    {s.code} · Volume {v.number}
                  </span>
                  <span style={{ fontSize: 13, lineHeight: 1.45, fontWeight: 700 }}>{volumeByLine(v)}</span>
                  <span style={{ fontSize: 12.5, lineHeight: 1.4, color: '#D5DEE7' }}>
                    {[v.pages ? `${v.pages} pages` : '', 'E-book', v.publishedDate ?? v.expectedDate].filter(Boolean).join(' · ')}
                  </span>
                  <span style={{ fontSize: 13, lineHeight: 1.55, color: '#E8EEF4', flex: '1 1 auto', overflow: 'hidden' }}>{excerpt(v.description[0])}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>View book details →</span>
                </span>
              </Link>
              <span style={{ fontSize: 12, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--ink-3,#3C4854)' }}>
                {s.code} · <strong style={{ fontWeight: 700, color: 'var(--ink,#101B27)' }}>Volume {v.number}</strong>
              </span>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 19, fontWeight: 600, lineHeight: 1.3 }}>
                <Link href={href} style={{ color: 'var(--ink,#101B27)' }}>
                  {v.title}
                </Link>
              </h3>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, fontWeight: 700, color: 'var(--ink-2,#1F2A36)' }}>{volumeNamesLine(v)}</p>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--muted,#505C68)' }}>{volumeDateLine(v)}</p>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, fontWeight: 700, color: 'var(--ink-2,#1F2A36)' }}>
                ISBN: {v.isbn ?? <span style={{ fontWeight: 400, fontStyle: 'italic', color: 'var(--muted,#505C68)' }}>To be assigned</span>}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default function SeriesIndex() {
  return (
    <div id="main-content" style={{ maxWidth: 1280, margin: '0 auto', padding: '20px var(--shell-pad) 0' }}>
      <style>{`.fc-cover{transition:transform .25s ease,box-shadow .25s ease}.fc-cover img{transition:transform .35s ease}.fc-card:hover .fc-cover,.fc-card:focus-within .fc-cover{transform:translateY(-4px) scale(1.03);box-shadow:0 18px 36px rgba(16,27,39,.28)!important}.fc-card:hover .fc-cover img,.fc-card:focus-within .fc-cover img{transform:scale(1.06)}.fc-peek{position:absolute;inset:0;display:flex;flex-direction:column;gap:10px;padding:18px 18px 16px;background:linear-gradient(180deg,rgba(9,20,33,.86),rgba(9,20,33,.95));color:#fff;opacity:0;transform:translateY(10px);transition:opacity .25s ease,transform .25s ease;overflow:hidden}.fc-card:hover .fc-peek,.fc-card:focus-within .fc-peek{opacity:1;transform:none}.fc-peek p{margin:0}@media (hover:none){.fc-peek{display:none}}@media (prefers-reduced-motion:reduce){.fc-cover,.fc-cover img,.fc-peek{transition:none}}@media (max-width:1000px){.fc-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}@media (max-width:760px){.fc-grid{gap:24px 16px!important}.fc-grid h3{font-size:16px!important}.srs-row{grid-template-columns:64px minmax(0,1fr)!important;gap:8px 14px!important}.srs-row>.srs-cover{width:64px!important;height:86px!important;padding:6px!important;grid-row:1/span 2}.srs-row>.srs-cover>span:first-child{font-size:13px!important}.srs-row>.srs-cover>span:last-child{font-size:5px!important}.srs-body{display:contents!important}.srs-body>*{grid-column:2}.srs-body>.srs-wide{grid-column:1/-1}.srs-body h2{font-size:20px!important}}`}</style>
      <nav aria-label="Breadcrumb" style={{ display: 'flex', gap: 8, fontSize: 13, color: 'var(--muted,#505C68)' }}>
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: 'var(--ink-2,#1F2A36)' }}>Book series</span>
      </nav>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '20px 0 24px', borderBottom: '1px solid var(--line,#DCE1E6)' }}>
        <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 38, fontWeight: 600, color: 'var(--ink,#101B27)', letterSpacing: '-.01em' }}>Book series</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: 'var(--ink-3,#3C4854)', maxWidth: '66ch' }}>
          Our book series publish research monographs, edited volumes, and conference proceedings. Every volume is peer reviewed and freely available online under CC BY 4.0. Proposals are welcome throughout the year.
        </p>
      </div>

      <VolumeStrip id="published-heading" title="Published volumes" volumes={published} />
      <VolumeStrip id="forthcoming-heading" title="Forthcoming volumes" volumes={forthcoming} />

      {series.map((s) => {
        const subject = subjects[s.subjectKey]
        return (
          <section key={s.slug} aria-labelledby={`series-${s.slug}`} className="srs-row" style={{ display: 'grid', gridTemplateColumns: '96px minmax(0,1fr)', gap: 24, padding: '28px 0', borderBottom: '1px solid var(--line,#DCE1E6)' }}>
            {s.profile.tile ? (
              <Link
                href={`/series/${s.slug}`}
                tabIndex={-1}
                aria-hidden="true"
                className="srs-cover"
                style={{ position: 'relative', width: 96, height: 128, borderTop: `4px solid ${subject.color}`, borderRadius: 2, overflow: 'hidden', boxShadow: '0 4px 10px rgba(16,27,39,.16)' }}
              >
                <Image src={s.profile.tile} alt="" fill sizes="96px" style={{ objectFit: 'cover' }} />
              </Link>
            ) : (
              <Link
                href={`/series/${s.slug}`}
                tabIndex={-1}
                aria-hidden="true"
                className="srs-cover"
                style={{ width: 96, height: 128, background: 'var(--brand,#0F2B46)', borderTop: `4px solid ${subject.color}`, borderRadius: 2, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 9, boxSizing: 'border-box', textDecoration: 'none' }}
              >
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: 17, fontWeight: 600, color: '#fff' }}>{s.code}</span>
                <span style={{ fontSize: 7, lineHeight: 1.3, color: '#C3CFDB' }}>{s.title}</span>
              </Link>
            )}
            <div className="srs-body" style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 12, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--ink-3,#3C4854)' }}>{s.profile.kicker}</span>
              <h2 id={`series-${s.slug}`} style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 24, fontWeight: 600, lineHeight: 1.25 }}>
                <Link href={`/series/${s.slug}`} style={{ color: 'var(--ink,#101B27)' }}>
                  {s.title}
                </Link>
              </h2>
              <p className="srs-wide" style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: 'var(--ink-3,#3C4854)', maxWidth: '75ch' }}>{s.scope}</p>
              <p className="srs-wide" style={{ margin: 0, fontSize: 13, color: 'var(--muted,#505C68)' }}>
                {s.profile.editorsLabel}: {s.profile.editors.map((e) => e.name).join(', ')}
              </p>
              <div className="srs-wide" style={{ display: 'flex', gap: '8px 18px', flexWrap: 'wrap', fontSize: 14, fontWeight: 500, marginTop: 4 }}>
                <Link href={`/series/${s.slug}`}>Series home</Link>
                <Link href={seriesPageHref(s.slug, 'propose-volume')}>Propose a volume</Link>
                <Link href={seriesPageHref(s.slug, 'volumes')}>{volumesLabel(s)}</Link>
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
