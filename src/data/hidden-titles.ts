/**
 * Titles taken off the public site for now (publisher, December 2026), by
 * portal slug, with the section their pages live under.
 *
 * A hidden title keeps its data file, its OJS journal and its harvest entry, so
 * bringing it back is deleting its line here. While it is listed:
 *  - menus, the journal and magazine pages, the home page, the sitemap, search
 *    and the submission picker leave it out (src/data/registry.ts);
 *  - its pages redirect to /journals, temporarily (next.config.ts);
 *  - the admin panel still lists it, with its doors into OJS.
 *
 * Read by next.config.ts as well, so it imports nothing.
 *
 * RETA's editorial board moved to TICR, and DTCR's to TQCIS, when they were hidden.
 */
export const HIDDEN_TITLES: Record<string, 'journals' | 'magazines'> = {
  reta: 'journals',
  dtcr: 'magazines',
}

export const isHiddenTitle = (slug: string) => Object.hasOwn(HIDDEN_TITLES, slug)
