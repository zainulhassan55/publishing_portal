/**
 * The OJS "Roles" relay: lets a signed-in member join further journals.
 *
 * Registration enrols a person in the journals they tick on the day, and
 * until this module nothing in the portal let them add another one later. An
 * editor who then tried to add them as a reviewer elsewhere hit "The selected
 * email address is already in use by another user" — OJS has one account per
 * person across the press, and only roles are per journal.
 *
 * OJS already has the self-service form for this: the Roles tab of its own
 * profile page, which offers every journal's self-registration roles (Reader,
 * Author, Reviewer — whichever the journal permits) to the signed-in account.
 * The portal drives that form server-side with the member's own OJS session,
 * exactly as the registration relay drives the registration form, so OJS
 * still decides what may be joined and records it as the member's own act.
 *
 * The flow, from pkp-lib stable-3_5_0 (ProfileTabHandler, RolesForm,
 * UserFormHelper, templates/user/userGroups.tpl):
 *
 *   1. GET  index/$$$call$$$/tab/user/profile-tab/roles
 *        → JSON `{ status, content }`, content being the form's HTML
 *   2. POST the form's own `action` (…/profile-tab/save-roles)
 *        → JSON `{ status: true }` on success
 *
 * ## The form replaces, it does not add
 *
 * `UserFormHelper::saveRoleContent` walks every self-registration group in
 * every journal and **ends** each one the account holds whose checkbox is not
 * in the submission. `RolesForm::execute` likewise replaces the reviewing
 * interests with whatever `interests[]` carries. Posting only the new tick
 * would therefore remove the member from every journal they had already
 * joined and wipe their interests.
 *
 * So the submission is always rebuilt from the form as OJS just rendered it:
 * every checkbox that is already checked, plus the additions, plus every
 * interest. The portal only ever adds — leaving a journal is not offered here,
 * because ending a reviewer role mid-review is an editorial matter.
 */

import { requireOjsBaseUrl } from '../ojs/config.ts'
import { OJS_SESSION_COOKIE } from './roles.ts'
import { parseCsrfToken } from './ojs-register.ts'

const TIMEOUT_MS = 15_000

export type SelfRole = 'reader' | 'author' | 'reviewer'

const ROLE_BY_PREFIX: Record<string, SelfRole> = {
  readerGroup: 'reader',
  authorGroup: 'author',
  reviewerGroup: 'reviewer',
}

export type RoleOption = {
  /** The checkbox name, e.g. `reviewerGroup[16]`. The group id is per journal and per install. */
  field: string
  role: SelfRole
  /** The user group's name as the journal titles it. */
  label: string
  /** Whether the account currently holds it. */
  held: boolean
}

export type RolesJournal = { name: string; roles: RoleOption[] }

export type RolesForm = {
  csrfToken: string
  /** Where the form posts, absolute. */
  action: string
  journals: RolesJournal[]
  interests: string[]
}

export type RolesResult =
  | { ok: true }
  | { ok: false; reason: 'signed-out' | 'ojs-unreachable' | 'rejected' | 'unknown-field'; message?: string }

const decode = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')

const clean = (html: string) => decode(html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())

/* -------------------------------- parsers --------------------------------- */

/**
 * The journals and their self-registration checkboxes.
 *
 * Each journal is one `fbvFormSection` rendered as
 * `<ul class="checkbox_and_radiobutton"><label>Journal</label><li>…</li></ul>`
 * (templates/form/formSection.tpl), and each role inside it is
 * `<li><label><input type="checkbox" name="reviewerGroup[16]" … checked="checked"/> Reviewer</label></li>`
 * (templates/form/checkbox.tpl). Splitting on the list keeps a journal's name
 * attached to its own group ids.
 */
export function parseRolesJournals(html: string): RolesJournal[] {
  const journals: RolesJournal[] = []

  for (const chunk of html.split(/<ul[^>]*class="[^"]*checkbox_and_radiobutton[^"]*"[^>]*>/).slice(1)) {
    const section = chunk.split(/<\/ul>/)[0]
    const name = section.match(/^\s*<label[^>]*>([\s\S]*?)<\/label>/)?.[1]
    if (!name) continue

    const roles: RoleOption[] = []
    for (const [, input, after] of section.matchAll(/(<input[^>]*type="checkbox"[^>]*>)([\s\S]*?)<\/label>/g)) {
      const field = input.match(/name="((readerGroup|authorGroup|reviewerGroup)\[\d+\])"/)
      if (!field) continue
      roles.push({
        field: field[1],
        role: ROLE_BY_PREFIX[field[2]],
        label: clean(after),
        held: /\schecked(?:="checked")?[\s/>]/.test(input),
      })
    }

    if (roles.length) journals.push({ name: clean(name), roles })
  }

  return journals
}

/** The reviewing interests, which tag-it renders as hidden list items. */
export function parseRolesInterests(html: string): string[] {
  const list = html.match(/<ul[^>]*class="interests"[^>]*>([\s\S]*?)<\/ul>/)?.[1]
  if (!list) return []
  return [...list.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => clean(m[1])).filter(Boolean)
}

/** The form's own `action`, made absolute against the URL it was fetched from. */
export function parseRolesAction(html: string, fetchedFrom: string): string | null {
  const raw = html.match(/<form[^>]*id="rolesForm"[^>]*action="([^"]+)"/)?.[1] ?? html.match(/<form[^>]*action="([^"]+)"[^>]*id="rolesForm"/)?.[1]
  if (!raw) return null
  try {
    const url = new URL(decode(raw), fetchedFrom)
    return url.origin === new URL(fetchedFrom).origin ? url.href : null
  } catch {
    return null
  }
}

/**
 * The body OJS must receive to add `add` without removing anything.
 *
 * Every held checkbox goes back in, the new ones join them, and every
 * interest is resent. Returns null when an addition is not a checkbox the form
 * offers — a stale page, or a crafted request — so nothing is sent.
 */
export function buildRolesBody(form: RolesForm, add: string[]): URLSearchParams | null {
  const offered = new Set(form.journals.flatMap((j) => j.roles.map((r) => r.field)))
  if (add.some((field) => !offered.has(field))) return null

  const fields = new Set([...form.journals.flatMap((j) => j.roles.filter((r) => r.held).map((r) => r.field)), ...add])

  const body = new URLSearchParams()
  if (form.csrfToken) body.append('csrfToken', form.csrfToken)
  for (const field of fields) body.append(field, 'on')
  for (const interest of form.interests) body.append('interests[]', interest)
  return body
}

/* --------------------------------- steps ---------------------------------- */

const rolesTabUrl = () => `${requireOjsBaseUrl()}/index.php/index/$$$call$$$/tab/user/profile-tab/roles`

const headersFor = (sid: string, userAgent?: string | null, extra: Record<string, string> = {}) => ({
  Cookie: `${OJS_SESSION_COOKIE}=${sid}`,
  Accept: 'application/json, text/html',
  'X-Requested-With': 'XMLHttpRequest',
  ...(userAgent ? { 'User-Agent': userAgent } : {}),
  ...extra,
})

/** Reads a component response; null when it is not a successful JSON message. */
async function readJsonMessage(response: Response): Promise<{ status: boolean; content?: unknown } | null> {
  if (response.status !== 200) return null
  try {
    const json = (await response.json()) as { status?: unknown; content?: unknown }
    return typeof json.status === 'boolean' ? { status: json.status, content: json.content } : null
  } catch {
    return null
  }
}

/**
 * Step 1: the Roles form as OJS renders it for this session.
 *
 * `signed-out` covers a redirect to login and a JSON refusal alike: either
 * way the OJS session behind the portal one is no longer usable.
 */
export async function fetchRolesForm(
  sid: string,
  userAgent?: string | null,
): Promise<{ ok: true; form: RolesForm } | { ok: false; reason: 'signed-out' | 'ojs-unreachable' }> {
  const url = rolesTabUrl()
  let response: Response
  try {
    response = await fetch(url, {
      headers: headersFor(sid, userAgent),
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return { ok: false, reason: 'ojs-unreachable' }
  }

  if (response.status >= 300 && response.status < 400) return { ok: false, reason: 'signed-out' }
  const message = await readJsonMessage(response)
  if (!message?.status || typeof message.content !== 'string') {
    return { ok: false, reason: response.status === 200 ? 'signed-out' : 'ojs-unreachable' }
  }

  const html = message.content
  const action = parseRolesAction(html, url)
  if (!action) return { ok: false, reason: 'ojs-unreachable' }

  return {
    ok: true,
    form: {
      csrfToken: parseCsrfToken(html),
      action,
      journals: parseRolesJournals(html),
      interests: parseRolesInterests(html),
    },
  }
}

/** Step 2: submit the held roles plus `add`. */
export async function postRoles(
  sid: string,
  form: RolesForm,
  add: string[],
  userAgent?: string | null,
): Promise<RolesResult> {
  const body = buildRolesBody(form, add)
  if (!body) return { ok: false, reason: 'unknown-field' }

  let response: Response
  try {
    response = await fetch(form.action, {
      method: 'POST',
      headers: headersFor(sid, userAgent, { 'Content-Type': 'application/x-www-form-urlencoded' }),
      body,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return { ok: false, reason: 'ojs-unreachable' }
  }

  if (response.status >= 300 && response.status < 400) return { ok: false, reason: 'signed-out' }
  const message = await readJsonMessage(response)
  if (!message) return { ok: false, reason: 'ojs-unreachable' }
  if (message.status) return { ok: true }

  // A failed validation re-renders the form; its error list says why.
  const html = typeof message.content === 'string' ? message.content : ''
  const reason = html.match(/class="[^"]*pkp_form_error[^"]*"[^>]*>([\s\S]*?)<\/(?:div|ul|span)>/)?.[1]
  return { ok: false, reason: 'rejected', ...(reason ? { message: clean(reason) } : {}) }
}
