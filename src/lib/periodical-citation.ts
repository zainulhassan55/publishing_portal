// Explicit extensions: the test suite runs under node:test with type
// stripping and no bundler.
import { citationFormats, type CitationFormat } from './citation.ts'

/**
 * Citations for a whole book series, for its home page. (Journal and magazine
 * home pages show none, by the publisher's choice in December 2026; their papers
 * cite individually.)
 *
 * None of the styles has a reference type made for this, so each follows the
 * shape its manual gives for a serial or a website: title, publisher, the
 * years it has run, the ISSN once one is assigned, and its URL. The start
 * year is the year of its earliest published work; with nothing published yet
 * there is no year rather than an invented one.
 */

export type PeriodicalCiteInput = {
  title: string
  kind: 'journal' | 'magazine' | 'series'
  publisher: string
  /** Electronic ISSN, else print; null until assigned. */
  issn: string | null
  /** Four-digit year of the earliest published work, or null. */
  since: string | null
  /** Absolute URL of the home page. */
  url: string
}

const key = (title: string) =>
  title
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !/^(of|and|the|for|in|on)$/i.test(w))
    .map((w) => w[0].toLowerCase())
    .join('') || 'periodical'

function periodicalCitation(format: CitationFormat, p: PeriodicalCiteInput): string {
  const issn = p.issn ? `ISSN ${p.issn}. ` : ''

  switch (format) {
    case 'apa':
    case 'plain':
      return `${p.title}${p.since ? ` (${p.since}–present)` : ''}. ${p.publisher}. ${issn}${p.url}`
    case 'mla':
      return `${p.title}. ${p.publisher}${p.since ? `, ${p.since}–` : ''}, ${p.url}.`
    case 'chicago':
      return `${p.title}. ${p.since ? `${p.since}–. ` : ''}${p.publisher}. ${issn}${p.url}.`
    case 'harvard':
      return `${p.title}${p.since ? ` (${p.since}–)` : ''}. ${p.publisher}. ${issn}Available at: ${p.url}.`
    case 'vancouver':
      return `${p.title} [Internet]. ${p.publisher}${p.since ? `; ${p.since}-` : ''}. ${issn}Available from: ${p.url}`
    case 'ieee':
      return `${p.title}. ${p.publisher}${p.since ? `, ${p.since}–present` : ''}. ${issn}[Online]. Available: ${p.url}`
    case 'bibtex':
      return [
        `@misc{${key(p.title)},`,
        `  title     = {${p.title}},`,
        `  publisher = {${p.publisher}},`,
        p.since ? `  year      = {${p.since}},` : null,
        p.issn ? `  issn      = {${p.issn}},` : null,
        `  url       = {${p.url}}`,
        '}',
      ]
        .filter(Boolean)
        .join('\n')
    case 'ris':
      return [
        p.kind === 'series' ? 'TY  - SER' : 'TY  - JFULL',
        `TI  - ${p.title}`,
        p.kind === 'series' ? null : `JF  - ${p.title}`,
        `PB  - ${p.publisher}`,
        p.since ? `PY  - ${p.since}` : null,
        p.issn ? `SN  - ${p.issn}` : null,
        `UR  - ${p.url}`,
        'ER  - ',
      ]
        .filter(Boolean)
        .join('\n')
    case 'endnote':
      return [
        '%0 Serial',
        `%T ${p.title}`,
        `%I ${p.publisher}`,
        p.since ? `%D ${p.since}` : null,
        p.issn ? `%@ ${p.issn}` : null,
        `%U ${p.url}`,
      ]
        .filter(Boolean)
        .join('\n')
  }
}

/** Every format, keyed by id — what the home page is handed. */
export const buildPeriodicalCitations = (p: PeriodicalCiteInput): Record<CitationFormat, string> =>
  Object.fromEntries(citationFormats.map((f) => [f.id, periodicalCitation(f.id, p)])) as Record<CitationFormat, string>

/** The earliest four-digit year among `dates` ("2026-03-01", "November 30, 2026"), or null. */
export const earliestYear = (dates: (string | null | undefined)[]): string | null => {
  const years = dates.map((d) => d?.match(/\b(\d{4})\b/)?.[1]).filter((y): y is string => Boolean(y))
  return years.length ? years.sort()[0] : null
}
