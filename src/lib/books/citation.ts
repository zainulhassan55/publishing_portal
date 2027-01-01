// Explicit extensions and type-only imports: the test suite runs under
// node:test with type stripping and no bundler.
import {
  apaName,
  closeAuthors,
  citationFormats,
  harvardName,
  ieeeName,
  invert,
  invertFull,
  serial,
  vancouverName,
  type CitationFormat,
} from '../citation.ts'
import { doiUrl, siteName } from '../site.ts'

/**
 * Citations for book volumes and their chapters, in the same styles and
 * exports the article page offers (src/lib/citation.ts).
 *
 * Books reach the site two ways — volumes announced in a series data file
 * (src/data/series/*) and volumes managed in the admin panel — so the
 * formatters take this neutral shape and each page maps its own data onto it.
 *
 * An authored book and an edited one cite differently in every style: the
 * people leading an edited volume are marked "(Ed.)" / "(Eds.)", and a
 * chapter of an edited volume names those editors after "In". A chapter of an
 * authored book names no editors.
 */

export type BookCiteInput = {
  /** Full title, subtitle included. */
  title: string
  /** The book's authors or editors, in order, as "Given Family". */
  people: string[]
  role: 'authors' | 'editors'
  /** Four-digit year of publication, or null ("n.d."). */
  year: string | null
  seriesTitle: string
  volume: number | null
  isbn: string | null
  doi: string | null
  /** The book's page range, "1–177" or "1-177"; null when not known. */
  pages: string | null
  /** Absolute URL of the volume page. */
  url: string
}

export type ChapterCiteInput = {
  title: string
  authors: string[]
  /** "1–24" or "1-24"; null when not known. */
  pages: string | null
  doi: string | null
  /** Absolute URL of the chapter (its anchor on the volume page). */
  url: string
}

export type Citations = Record<CitationFormat, string>

/* --------------------------------- shared --------------------------------- */

const yearOf = (b: BookCiteInput) => b.year ?? 'n.d.'
const locator = (x: { doi: string | null; url: string }) => (x.doi ? doiUrl(x.doi) : x.url)
const enDash = (pages: string) => pages.replace(/\s*[-–]\s*/, '–')
const isEdited = (b: BookCiteInput) => b.role === 'editors' && b.people.length > 0
const plural = (n: number, one: string, many: string) => (n > 1 ? many : one)

const apaList = (names: string[]) => {
  const forms = names.map(apaName)
  return forms.length > 20 ? `${forms.slice(0, 19).join(', ')}, … ${forms[forms.length - 1]}` : serial(forms, '&')
}
/** Editors after "In", initials first: "A. N. Okafor & D. Reyes". */
const apaInList = (names: string[]) => {
  const forms = names.map(ieeeName)
  if (forms.length <= 2) return forms.join(' & ')
  return `${forms.slice(0, -1).join(', ')}, & ${forms[forms.length - 1]}`
}
const mlaList = (names: string[]) =>
  names.length === 0
    ? ''
    : names.length === 1
      ? invertFull(names[0])
      : names.length === 2
        ? `${invertFull(names[0])}, and ${names[1]}`
        : `${invertFull(names[0])}, et al.`
const mlaEditedBy = (names: string[]) => (names.length > 2 ? `${names[0]} et al.` : names.join(' and '))
const chicagoList = (names: string[]) => {
  const listed = names.length > 10 ? names.slice(0, 7) : names
  const forms = listed.map((n, i) => (i === 0 ? invertFull(n) : n))
  if (names.length > 10) return `${forms.join(', ')}, et al.`
  if (forms.length === 2) return `${forms[0]}, and ${forms[1]}`
  return serial(forms, 'and')
}
const harvardList = (names: string[]) => {
  const forms = names.map(harvardName)
  if (forms.length > 3) return `${forms[0]} et al.`
  if (forms.length <= 1) return forms.join('')
  return `${forms.slice(0, -1).join(', ')} and ${forms[forms.length - 1]}`
}
const vancouverList = (names: string[]) => {
  const forms = names.map(vancouverName)
  return forms.length > 6 ? `${forms.slice(0, 6).join(', ')}, et al.` : forms.join(', ')
}
const ieeeList = (names: string[]) => {
  const forms = names.map(ieeeName)
  if (forms.length > 6) return `${forms[0]} et al.`
  if (forms.length <= 2) return forms.join(' and ')
  return `${forms.slice(0, -1).join(', ')}, and ${forms[forms.length - 1]}`
}

/** "Chui, K.T., Gaurav, A." — Springer lists every name, initials unspaced. */
const springerList = (names: string[]) => names.map(harvardName).join(', ')

/**
 * APA's sentence case for a book or chapter title: capitals only on the first
 * word, the first word after a colon, and words that are capitalised inside
 * (acronyms such as AI, IoT, 6G). "Quantum-Safe Cyber Defense: Cryptography,
 * Protocols" → "Quantum-safe cyber defense: Cryptography, protocols".
 * Proper nouns cannot be told apart and are lowered too.
 */
export const sentenceCase = (title: string) => {
  let start = true
  return title
    .split(/(\s+)/)
    .map((token) => {
      if (/^\s+$/.test(token)) return token
      const word = token
        .split('-')
        .map((part, i) => {
          if (/[A-Z0-9]/.test(part.slice(1))) return part
          if (start && i === 0) return part
          return part.toLowerCase()
        })
        .join('-')
      start = /:$/.test(token)
      return word
    })
    .join('')
}

const harvardEnd = (x: { doi: string | null; url: string }) => (x.doi ? `doi: ${x.doi}.` : `Available at: ${x.url}.`)
const vancouverEnd = (x: { doi: string | null; url: string }) => (x.doi ? `doi:${x.doi}` : `Available from: ${x.url}`)
const ieeeEnd = (x: { doi: string | null; url: string }) => (x.doi ? `, doi: ${x.doi}.` : `. [Online]. Available: ${x.url}`)

const bibKey = (people: string[], year: string, title: string) => {
  const family = (people[0]?.split(/\s+/).pop() ?? 'anon').toLowerCase().replace(/[^a-z]/g, '') || 'anon'
  const word = title.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '') || 'book'
  return `${family}${year.replace(/[^0-9]/g, '') || 'nd'}${word}`
}

const fill = (build: (format: CitationFormat) => string): Citations =>
  Object.fromEntries(citationFormats.map((f) => [f.id, build(f.id)])) as Citations

/* ---------------------------------- book ---------------------------------- */

function bookCitation(format: CitationFormat, b: BookCiteInput): string {
  const y = yearOf(b)
  const ed = isEdited(b)
  const n = b.people.length
  const loc = locator(b)
  const pages = b.pages ? enDash(b.pages) : null

  switch (format) {
    case 'apa': {
      // APA 7: title in sentence case, series and volume in parentheses, the
      // DOI when there is one (publisher's model, January 2027).
      const series = ` (${b.seriesTitle}${b.volume ? `, Vol. ${b.volume}` : ''})`
      const end = b.doi ? ` ${doiUrl(b.doi)}` : ''
      if (!n) return `${sentenceCase(b.title)}${series}. (${y}). ${siteName}.${end}`
      const lead = `${apaList(b.people)}${ed ? ` (${plural(n, 'Ed.', 'Eds.')}).` : ''}`
      return `${lead} (${y}). ${sentenceCase(b.title)}${series}. ${siteName}.${end}`
    }
    case 'plain': {
      const detail = [b.volume ? `Vol. ${b.volume}` : null, pages ? `pp. ${pages}` : null].filter(Boolean).join(', ')
      const vol = detail ? ` (${detail})` : ''
      if (!n) return `${b.title}${vol}. (${y}). ${siteName}. ${loc}`
      const lead = `${apaList(b.people)}${ed ? ` (${plural(n, 'Ed.', 'Eds.')}).` : ''}`
      return `${lead} (${y}). ${b.title}${vol}. ${siteName}. ${loc}`
    }
    case 'mla': {
      const lead = n ? `${mlaList(b.people)}${ed ? `, ${plural(n, 'editor', 'editors')}` : ''}` : ''
      const series = `${b.seriesTitle}${b.volume ? `, vol. ${b.volume}` : ''}.`
      return `${closeAuthors(lead)}${b.title}. ${siteName}, ${y}${pages ? `, pp. ${pages}` : ''}, ${loc}. ${series}`
    }
    case 'chicago': {
      const lead = n ? `${chicagoList(b.people)}${ed ? `, ${plural(n, 'ed', 'eds')}` : ''}` : ''
      return `${closeAuthors(lead)}${y}. ${b.title}. ${b.seriesTitle}${b.volume ? ` ${b.volume}` : ''}. ${siteName}${pages ? `, ${pages}` : ''}. ${loc}.`
    }
    case 'harvard': {
      const lead = n ? `${harvardList(b.people)}${ed ? ` (${plural(n, 'ed.', 'eds.')})` : ''} ` : ''
      return `${lead}(${y}) ${b.title}. (${b.seriesTitle}${b.volume ? `, ${b.volume}` : ''}). ${siteName}${pages ? `, pp. ${pages}` : ''}. ${harvardEnd(b)}`
    }
    case 'vancouver': {
      const lead = n ? `${vancouverList(b.people)}${ed ? `, ${plural(n, 'editor', 'editors')}` : ''}` : ''
      return `${closeAuthors(lead)}${b.title}. ${siteName}; ${y}.${pages ? ` p. ${pages}.` : ''} (${b.seriesTitle}${b.volume ? `; vol. ${b.volume}` : ''}). ${vancouverEnd(b)}`
    }
    case 'ieee': {
      const lead = n ? `${ieeeList(b.people)}${ed ? `, ${plural(n, 'Ed.', 'Eds.')}` : ''}, ` : ''
      // K. T. Chui and A. Gaurav, Title, Series, vol. 1. NextGenIQ Press, 2026, ISBN: … (publisher's model, January 2027)
      const series = `${b.seriesTitle}${b.volume ? `, vol. ${b.volume}` : ''}`
      const ids = [b.isbn ? `ISBN: ${b.isbn}` : null, b.doi ? `doi: ${b.doi}` : null].filter(Boolean).join(', ')
      return `${lead}${b.title}, ${series}. ${siteName}, ${y}${ids ? `, ${ids}` : ''}.`
    }
    case 'springer': {
      // Chui, K.T., Gaurav, A.: Title. Series, vol. 1. NextGenIQ Press (2026). ISBN: … (publisher's model, January 2027)
      const lead = n ? `${springerList(b.people)}${ed ? ' (eds.)' : ''}: ` : ''
      const ids = [b.isbn ? `ISBN: ${b.isbn}` : null, b.doi ? doiUrl(b.doi) : null].filter(Boolean).join('. ')
      return `${lead}${b.title}. ${b.seriesTitle}${b.volume ? `, vol. ${b.volume}` : ''}. ${siteName} (${y}).${ids ? ` ${ids}.` : ''}`
    }
    case 'bibtex': {
      // Full given names and the publisher's field order (January 2027).
      const lines = [
        `@book{${bibKey(b.people, y, b.title)},`,
        n ? `  ${ed ? 'editor' : 'author'}    = {${b.people.map(invertFull).join(' and ')}},` : null,
        `  title     = {${b.title}},`,
        `  series    = {${b.seriesTitle}},`,
        b.volume ? `  volume    = {${b.volume}},` : null,
        `  publisher = {${siteName}},`,
        `  year      = {${y}},`,
        b.isbn ? `  isbn      = {${b.isbn}},` : null,
        b.doi ? `  doi       = {${b.doi}},` : null,
      ].filter((line): line is string => Boolean(line))
      // No comma after the last field, as in the publisher's example.
      lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '')
      return [...lines, '}'].join('\n')
    }
    case 'ris': {
      const [start, end] = (pages ?? '').split('–')
      const lines = [
        'TY  - BOOK',
        ...b.people.map((p) => `${ed ? 'ED' : 'AU'}  - ${invert(p)}`),
        `TI  - ${b.title}`,
        `T3  - ${b.seriesTitle}`,
        b.volume ? `VL  - ${b.volume}` : null,
        start ? `SP  - ${start}` : null,
        end ? `EP  - ${end}` : null,
        `PY  - ${y}`,
        `PB  - ${siteName}`,
        b.isbn ? `SN  - ${b.isbn}` : null,
        b.doi ? `DO  - ${b.doi}` : null,
        `UR  - ${loc}`,
        'ER  - ',
      ]
      return lines.filter(Boolean).join('\n')
    }
    case 'endnote': {
      const lines = [
        ed ? '%0 Edited Book' : '%0 Book',
        ...b.people.map((p) => `${ed ? '%E' : '%A'} ${invert(p)}`),
        `%T ${b.title}`,
        `%S ${b.seriesTitle}`,
        b.volume ? `%V ${b.volume}` : null,
        pages ? `%P ${pages}` : null,
        `%I ${siteName}`,
        `%D ${y}`,
        b.isbn ? `%@ ${b.isbn}` : null,
        b.doi ? `%R ${b.doi}` : null,
        `%U ${loc}`,
      ]
      return lines.filter(Boolean).join('\n')
    }
  }
}

/* --------------------------------- chapter -------------------------------- */

function chapterCitation(format: CitationFormat, c: ChapterCiteInput, b: BookCiteInput): string {
  const y = yearOf(b)
  const eds = isEdited(b) ? b.people : []
  const pages = c.pages ? enDash(c.pages) : null
  const loc = locator(c)

  switch (format) {
    case 'apa':
    case 'plain': {
      const detail = [b.volume ? `Vol. ${b.volume}` : null, pages ? `pp. ${pages}` : null].filter(Boolean).join(', ')
      const inEds = eds.length ? `${apaInList(eds)} (${plural(eds.length, 'Ed.', 'Eds.')}), ` : ''
      const title = format === 'apa' ? sentenceCase(c.title) : c.title
      const book = format === 'apa' ? sentenceCase(b.title) : b.title
      const lead = c.authors.length ? `${apaList(c.authors)} (${y}). ${title}.` : `${title}. (${y}).`
      return `${lead} In ${inEds}${book}${detail ? ` (${detail})` : ''}. ${siteName}. ${loc}`
    }
    case 'mla': {
      const editedBy = eds.length ? `edited by ${mlaEditedBy(eds)}, ` : ''
      return `${closeAuthors(mlaList(c.authors))}"${c.title}." ${b.title}, ${editedBy}${siteName}, ${y}${pages ? `, pp. ${pages}` : ''}, ${loc}.`
    }
    case 'chicago': {
      const editedBy = eds.length ? `, edited by ${serial(eds, 'and')}` : ''
      return `${closeAuthors(chicagoList(c.authors))}${y}. "${c.title}." In ${b.title}${editedBy}${pages ? `, ${pages}` : ''}. ${b.seriesTitle}${b.volume ? ` ${b.volume}` : ''}. ${siteName}. ${loc}.`
    }
    case 'harvard': {
      const inEds = eds.length ? `${harvardList(eds)} (${plural(eds.length, 'ed.', 'eds.')}) ` : ''
      const lead = c.authors.length ? `${harvardList(c.authors)} ` : ''
      return `${lead}(${y}) '${c.title}', in ${inEds}${b.title}. ${siteName}${pages ? `, pp. ${pages}` : ''}. ${harvardEnd(c)}`
    }
    case 'vancouver': {
      const inEds = eds.length ? `${vancouverList(eds)}, ${plural(eds.length, 'editor', 'editors')}. ` : ''
      return `${closeAuthors(vancouverList(c.authors))}${c.title}. In: ${inEds}${b.title}. ${siteName}; ${y}.${pages ? ` p. ${pages}.` : ''} ${vancouverEnd(c)}`
    }
    case 'ieee': {
      const lead = c.authors.length ? `${ieeeList(c.authors)}, ` : ''
      const inEds = eds.length ? `, ${ieeeList(eds)}, ${plural(eds.length, 'Ed.', 'Eds.')}` : ''
      return `${lead}"${c.title}," in ${b.title}${inEds}. ${siteName}, ${y}${pages ? `, pp. ${pages}` : ''}${ieeeEnd(c)}`
    }
    case 'springer': {
      // Chui, K.T., Gaurav, A.: Chapter. In: Book. Series, vol. 1, pp. 1–34. NextGenIQ Press (2026)
      const lead = c.authors.length ? `${springerList(c.authors)}: ` : ''
      const inEds = eds.length ? `${springerList(eds)} (eds.) ` : ''
      const series = `${b.seriesTitle}${b.volume ? `, vol. ${b.volume}` : ''}${pages ? `, pp. ${pages}` : ''}`
      return `${lead}${c.title}. In: ${inEds}${b.title}. ${series}. ${siteName} (${y}).${c.doi ? ` ${doiUrl(c.doi)}` : ''}`
    }
    case 'bibtex': {
      const lines = [
        `@incollection{${bibKey(c.authors, y, c.title)},`,
        c.authors.length ? `  author    = {${c.authors.map(invertFull).join(' and ')}},` : null,
        `  title     = {${c.title}},`,
        `  booktitle = {${b.title}},`,
        eds.length ? `  editor    = {${eds.map(invertFull).join(' and ')}},` : null,
        `  publisher = {${siteName}},`,
        `  year      = {${y}},`,
        pages ? `  pages     = {${pages.replace('–', '--')}},` : null,
        `  series    = {${b.seriesTitle}},`,
        b.volume ? `  volume    = {${b.volume}},` : null,
        b.isbn ? `  isbn      = {${b.isbn}},` : null,
        c.doi ? `  doi       = {${c.doi}},` : null,
        `  url       = {${loc}}`,
        '}',
      ]
      return lines.filter(Boolean).join('\n')
    }
    case 'ris': {
      const [start, end] = (pages ?? '').split('–')
      const lines = [
        'TY  - CHAP',
        ...c.authors.map((a) => `AU  - ${invert(a)}`),
        `TI  - ${c.title}`,
        `T2  - ${b.title}`,
        ...eds.map((e) => `ED  - ${invert(e)}`),
        `T3  - ${b.seriesTitle}`,
        b.volume ? `VL  - ${b.volume}` : null,
        start ? `SP  - ${start}` : null,
        end ? `EP  - ${end}` : null,
        `PY  - ${y}`,
        `PB  - ${siteName}`,
        b.isbn ? `SN  - ${b.isbn}` : null,
        c.doi ? `DO  - ${c.doi}` : null,
        `UR  - ${loc}`,
        'ER  - ',
      ]
      return lines.filter(Boolean).join('\n')
    }
    case 'endnote': {
      const lines = [
        '%0 Book Section',
        ...c.authors.map((a) => `%A ${invert(a)}`),
        `%T ${c.title}`,
        `%B ${b.title}`,
        ...eds.map((e) => `%E ${invert(e)}`),
        `%S ${b.seriesTitle}`,
        b.volume ? `%V ${b.volume}` : null,
        pages ? `%P ${pages}` : null,
        `%I ${siteName}`,
        `%D ${y}`,
        b.isbn ? `%@ ${b.isbn}` : null,
        c.doi ? `%R ${c.doi}` : null,
        `%U ${loc}`,
      ]
      return lines.filter(Boolean).join('\n')
    }
  }
}

/** Every format for a volume, keyed by id — what the volume page is handed. */
export const buildBookCitations = (book: BookCiteInput): Citations => fill((f) => bookCitation(f, book))

/** Every format for one chapter of `book`. */
export const buildChapterCitations = (chapter: ChapterCiteInput, book: BookCiteInput): Citations =>
  fill((f) => chapterCitation(f, chapter, book))

/** "November 30, 2026" or "2026-11-30" → "2026"; null when there is no year in it. */
export const yearFrom = (date: string | null | undefined): string | null => date?.match(/\b(\d{4})\b/)?.[1] ?? null
