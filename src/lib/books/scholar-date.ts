/**
 * A volume's free-text publication date ("November 30, 2026", "30 November
 * 2026", "2026-11-30") as Google Scholar's YYYY/MM/DD, or just the year when
 * that is all it holds. Parsed by hand: `new Date()` reads it in the server's
 * time zone and can land a day early. Null when there is no year in it.
 */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

export function scholarDateFrom(text: string | null | undefined): string | null {
  if (!text) return null
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  if (iso) return `${iso[1]}/${iso[2]}/${iso[3]}`
  const year = text.match(/\b(\d{4})\b/)?.[1]
  if (!year) return null
  const month = MONTHS.findIndex((m) => text.toLowerCase().includes(m))
  const day = text.replace(year, '').match(/\b(\d{1,2})\b/)?.[1]
  if (month < 0) return year
  const mm = String(month + 1).padStart(2, '0')
  return day ? `${year}/${mm}/${day.padStart(2, '0')}` : `${year}/${mm}`
}
