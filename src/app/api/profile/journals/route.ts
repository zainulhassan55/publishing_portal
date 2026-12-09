import { cookies } from 'next/headers'
import { handler, enforceRateLimit, jsonError, jsonOk, readJson } from '@/lib/api'
import { PORTAL_SESSION_COOKIE, readSession, touchSession, type PortalSession } from '@/lib/auth/portal-session'
import { originAllowed } from '@/lib/auth/csrf'
import { requireMember } from '@/lib/auth/require'
import { fetchOjsIdentity } from '@/lib/auth/ojs-login'
import { fetchRolesForm, postRoles, type RolesJournal } from '@/lib/auth/ojs-roles'
import { ojsBaseUrl } from '@/lib/ojs/config'

export const dynamic = 'force-dynamic'

/**
 * The journals a member belongs to, and joining more after registration.
 *
 * OJS owns the roles; this route relays its own profile Roles form with the
 * member's OJS session (src/lib/auth/ojs-roles.ts), so what may be joined is
 * whatever each journal allows people to choose for themselves. Joining only:
 * the route never ends a role, and resends every role already held because
 * OJS would otherwise end them.
 */

/**
 * The member's portal session, which carries the OJS session id the relay
 * needs. `requireMember()` runs first in each handler, so this only ever
 * reads a session that is already known to be live.
 */
const sessionFor = async (): Promise<{ token: string; session: PortalSession } | null> => {
  const token = (await cookies()).get(PORTAL_SESSION_COOKIE)?.value
  const session = token ? await readSession(token) : null
  return token && session ? { token, session } : null
}

const unavailable = () => jsonError('ojs-unreachable', 502, { message: 'The editorial system did not respond. Try again in a moment.' })
const signedOut = () => jsonError('unauthenticated', 401, { message: 'Your session has ended. Sign in again to change your journals.' })

const view = (journals: RolesJournal[]) => ({
  journals: journals.map((j) => ({ name: j.name, roles: j.roles.map(({ field, role, label, held }) => ({ field, role, label, held })) })),
})

export const GET = handler(async (request) => {
  if (!ojsBaseUrl) return unavailable()
  const member = await requireMember()
  if (member instanceof Response) return member
  const current = await sessionFor()
  if (!current) return signedOut()

  const result = await fetchRolesForm(current.session.ojsSid, request.headers.get('user-agent'))
  if (!result.ok) return result.reason === 'signed-out' ? signedOut() : unavailable()
  return jsonOk(view(result.form.journals))
})

export const POST = handler(async (request) => {
  if (!ojsBaseUrl) return unavailable()
  // Changes roles in OJS on the member's behalf, so a cross-site post riding
  // the session cookie is refused even though SameSite=Lax already blocks most.
  if (!originAllowed(request, process.env.NEXT_PUBLIC_SITE_URL)) return jsonError('forbidden', 403)
  enforceRateLimit(request, 'profile-journals', 10)
  const member = await requireMember()
  if (member instanceof Response) return member

  const current = await sessionFor()
  if (!current) return signedOut()

  const body = await readJson<{ add?: unknown }>(request)
  const add = Array.isArray(body.add) ? [...new Set(body.add.filter((f): f is string => typeof f === 'string'))] : []
  if (add.length === 0) return jsonError('validation', 422, { message: 'Tick at least one role to join.' })

  const userAgent = request.headers.get('user-agent')
  const { ojsSid } = current.session

  // Read fresh rather than trusting the page: what is held may have changed
  // since it loaded, and the post must carry exactly what OJS holds now.
  const before = await fetchRolesForm(ojsSid, userAgent)
  if (!before.ok) return before.reason === 'signed-out' ? signedOut() : unavailable()

  const result = await postRoles(ojsSid, before.form, add, userAgent)
  if (!result.ok) {
    if (result.reason === 'signed-out') return signedOut()
    if (result.reason === 'ojs-unreachable') return unavailable()
    if (result.reason === 'unknown-field') {
      return jsonError('validation', 422, { message: 'That journal is no longer open for self-registration. Reload the page and try again.' })
    }
    console.warn(`[profile-journals] OJS refused roles for user=${current.session.user.id}:`, result.message ?? '(no message)')
    return jsonError('rejected', 422, { message: result.message ?? 'The editorial system did not accept the change.' })
  }

  // Confirm from OJS rather than assume, and fail loudly if a held role was
  // lost — that would mean OJS changed how the form saves.
  const after = await fetchRolesForm(ojsSid, userAgent)
  if (!after.ok) return jsonOk({ ...view(before.form.journals), saved: true, confirmed: false })

  const heldAfter = new Set(after.form.journals.flatMap((j) => j.roles.filter((r) => r.held).map((r) => r.field)))
  const lost = before.form.journals.flatMap((j) => j.roles.filter((r) => r.held && !heldAfter.has(r.field)).map((r) => r.field))
  if (lost.length) console.error(`[profile-journals] roles LOST for user=${current.session.user.id} after save:`, lost.join(', '))
  const missing = add.filter((field) => !heldAfter.has(field))
  if (missing.length) console.warn(`[profile-journals] requested roles not held after save for user=${current.session.user.id}:`, missing.join(', '))

  // The cached identity carries roles; refresh it now so the menu and the
  // dashboard reflect the new journals without waiting for revalidation.
  const identity = await fetchOjsIdentity(ojsSid, userAgent)
  if (identity) await touchSession(current.token, identity, identity.csrfToken ?? null)

  return jsonOk({ ...view(after.form.journals), saved: true, confirmed: missing.length === 0 })
})
