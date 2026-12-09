import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { JournalHome, type HomeArticle } from '@/components/mockup/JournalHome'
import { contributorLine } from '@/components/series/SeriesPageView'
import { publishedVolumes } from '@/lib/books/volumes'
import { getSeries, series, visibleVolumes, volumeDateLine, volumeNamesLine, volumeStatusLine, volumesLabel } from '@/data/registry'
import { clampText, formatDate } from '@/lib/format'
import { VOLUME_FORMATS } from '@/lib/forms/options'
import { getPublication, mastheadFor } from '@/lib/publication'
import { withSharing } from '@/lib/metadata'
import { seriesIssn } from '@/data/issn'
import { buildPeriodicalCitations, earliestYear } from '@/lib/periodical-citation'
import { absoluteUrl, siteName } from '@/lib/site'

export function generateStaticParams() {
  return series.map((s) => ({ slug: s.slug }))
}

/** Volumes come from the database; the admin volume screen purges this page on every change. */
export const revalidate = 3600

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const item = getSeries(slug)
  if (!item) return { title: 'Series not found' }

  return withSharing({
    title: `${item.title} (${item.code})`,
    description: clampText(item.scope),
    alternates: { canonical: `/series/${item.slug}` },
  })
}

export default async function SeriesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const item = getSeries(slug)
  const pub = getPublication('series', slug)
  if (!item || !pub) notFound()

  const masthead = mastheadFor(pub, 'home', true)
  const empty = item.pages.find((p) => p.id === 'volumes')?.blocks[0]?.paragraphs?.[0] ?? ''
  const fromAdmin = await publishedVolumes(slug)
  const adminSlugs = new Set(fromAdmin.map((v) => v.slug))
  const announced: HomeArticle[] = visibleVolumes(item)
    .filter((v) => !adminSlugs.has(v.slug))
    .map((v) => ({
      id: `announced-${v.slug}`,
      href: `/series/${slug}/volumes/${v.slug}`,
      // "Forthcoming · E-book", plus the access model once confirmed (publisher, November 2026).
      type: volumeStatusLine(v),
      access: null,
      title: v.title,
      authorLine: volumeNamesLine(v),
      image: v.cover ?? item.profile.tile,
      lead: `Volume ${v.number}`,
      meta: volumeDateLine(v),
      isbn: v.isbn,
    }))
  const items: HomeArticle[] = [...announced, ...fromAdmin.map((v) => ({
    id: String(v.id),
    href: `/series/${slug}/volumes/${v.slug}`,
    type: VOLUME_FORMATS.find((f) => f.value === v.format)?.label ?? 'Volume',
    title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title,
    authorLine: contributorLine(v),
    image: v.coverUploadId ? `/series/${slug}/volumes/${v.slug}/cover` : item.profile.tile,
    lead: v.volumeNumber ? `Volume ${v.volumeNumber}` : 'Volume',
    isbn: v.isbnOnline ?? v.isbnPrint ?? null,
    meta: [v.publishedAt ? formatDate(v.publishedAt) : '', v.doi ? `doi.org/${v.doi}` : '']
      .filter(Boolean)
      .join(' · '),
  }))].slice(0, 5)

  const citations = buildPeriodicalCitations({
    title: item.title,
    kind: 'series',
    publisher: siteName,
    issn: seriesIssn[slug]?.electronic ?? seriesIssn[slug]?.print ?? null,
    since: earliestYear([...visibleVolumes(item).map((v) => v.publishedDate), ...fromAdmin.map((v) => v.publishedAt)]),
    url: absoluteUrl(`/series/${slug}`),
  })

  return (
    <JournalHome
      masthead={masthead}
      topics={item.topics}
      aimsHref={pub.pageHref('aims-scope')}
      listTitle={volumesLabel(item)}
      listHref={pub.pageHref('volumes')}
      items={items}
      emptyText={empty}
      editorsLabel={item.profile.editorsLabel}
      editors={item.profile.editors}
      editorsNote={item.profile.editorsNote}
      boardHref={pub.pageHref('editorial-board')}
      cta={{
        title: `Propose a volume for ${item.code}`,
        text: 'Proposals for monographs, edited volumes and conference proceedings are welcome throughout the year.',
        label: 'Propose a volume',
        href: pub.pageHref('propose-volume'),
        secondary: { label: 'Author and editor guidelines', href: pub.pageHref('author-editor-guidelines') },
      }}
      groups={masthead.groups}
      cite={{ heading: 'Cite this series', citations, filename: item.code.toLowerCase() }}
    />
  )
}
