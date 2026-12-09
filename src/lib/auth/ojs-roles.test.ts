import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { buildRolesBody, parseRolesAction, parseRolesInterests, parseRolesJournals, type RolesForm } from './ojs-roles.ts'

/**
 * Markup assembled from the pkp-lib stable-3_5_0 templates the Roles tab
 * renders (user/rolesForm.tpl, user/userGroups.tpl, form/formSection.tpl,
 * form/checkbox.tpl, form/interestsInput.tpl), trimmed to what is parsed.
 * Re-check against the live tab after an OJS upgrade.
 */
const FORM = `
<form class="pkp_form" id="rolesForm" method="post" action="https://example.org/ojs/index.php/index/$$$call$$$/tab/user/profile-tab/save-roles" enctype="multipart/form-data">
  <input type="hidden" name="csrfToken" value="tok123">
  <div id="userGroups" class="section border">
    <div class="section  "><ul class="checkbox_and_radiobutton"><label >Journal of Digital Management &amp; Intelligent Enterprises</label>
      <li><label><input type="checkbox" id="readerGroup-5" name="readerGroup[5]"  class="field checkbox" checked="checked"/> Reader </label></li>
      <li><label><input type="checkbox" id="authorGroup-4" name="authorGroup[4]"  class="field checkbox"/> Author </label></li>
      <li><label><input type="checkbox" id="reviewerGroup-6" name="reviewerGroup[6]"  class="field checkbox" checked="checked"/> Reviewer </label></li>
    </ul></div>
    <div class="section  "><ul class="checkbox_and_radiobutton"><label >Transactions on Quantum Computing</label>
      <li><label><input type="checkbox" id="readerGroup-15" name="readerGroup[15]"  class="field checkbox"/> Reader </label></li>
      <li><label><input type="checkbox" id="reviewerGroup-16" name="reviewerGroup[16]"  class="field checkbox"/> Reviewer </label></li>
    </ul></div>
    <div class="section  ">
      <div id="interests"><ul class="interests"><li class="hidden">machine learning</li><li class="hidden">R&amp;D policy</li></ul></div>
    </div>
  </div>
</form>`

test('reads each journal with its own roles and what is held', () => {
  const journals = parseRolesJournals(FORM)
  assert.equal(journals.length, 2)
  assert.equal(journals[0].name, 'Journal of Digital Management & Intelligent Enterprises')
  assert.deepEqual(
    journals[0].roles.map((r) => [r.field, r.role, r.label, r.held]),
    [
      ['readerGroup[5]', 'reader', 'Reader', true],
      ['authorGroup[4]', 'author', 'Author', false],
      ['reviewerGroup[6]', 'reviewer', 'Reviewer', true],
    ],
  )
  assert.equal(journals[1].name, 'Transactions on Quantum Computing')
  assert.ok(journals[1].roles.every((r) => !r.held))
})

test('reads the reviewing interests', () => {
  assert.deepEqual(parseRolesInterests(FORM), ['machine learning', 'R&D policy'])
})

test('reads the form action and refuses one on another origin', () => {
  const from = 'https://example.org/ojs/index.php/index/$$$call$$$/tab/user/profile-tab/roles'
  assert.equal(parseRolesAction(FORM, from), 'https://example.org/ojs/index.php/index/$$$call$$$/tab/user/profile-tab/save-roles')
  assert.equal(parseRolesAction(FORM.replace('https://example.org', 'https://evil.example'), from), null)
})

const form = (): RolesForm => ({
  csrfToken: 'tok123',
  action: 'https://example.org/save',
  journals: parseRolesJournals(FORM),
  interests: parseRolesInterests(FORM),
})

test('resends every held role and interest alongside the addition', () => {
  // OJS ends any self-registration role missing from the post and replaces the
  // interests wholesale, so dropping either here would remove the member from
  // JDMIE while adding them to TQCIS.
  const body = buildRolesBody(form(), ['readerGroup[15]', 'reviewerGroup[16]'])
  assert.ok(body)
  assert.equal(body.get('csrfToken'), 'tok123')
  for (const field of ['readerGroup[5]', 'reviewerGroup[6]', 'readerGroup[15]', 'reviewerGroup[16]']) {
    assert.equal(body.get(field), 'on', field)
  }
  assert.equal(body.get('authorGroup[4]'), null)
  assert.deepEqual(body.getAll('interests[]'), ['machine learning', 'R&D policy'])
})

test('sends nothing when asked for a checkbox the form does not offer', () => {
  assert.equal(buildRolesBody(form(), ['reviewerGroup[999]']), null)
  assert.equal(buildRolesBody(form(), ['managerGroup[1]']), null)
})
