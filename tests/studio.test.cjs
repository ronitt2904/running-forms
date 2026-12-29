// Run from the repo root: node tests/studio.test.cjs
const assert = require('assert'), { r, s, replies } = require('./scenario.cjs')();
const c = s.ctx, J = JSON.parse;
assert(replies.every((x) => x.ok), JSON.stringify(replies));
let d = J(c.getStudio()); const [A, B, C] = ['a', 'b', 'c'].map((x) => 'ath-' + x.repeat(12)), id = (x) => x.repeat(32);
assert.equal(d.forms.length, 2); assert.equal(d.forms[0].responses.length, 3); assert.equal(d.athletes.length, 3);
assert.deepEqual(d.athletes.map((a) => a.matches), [[B], [A], []]);
// each response keeps the form as it was
const label = (x) => J(c.getResponse('intake', id(x))).def.steps[0].fields[0].label;
assert.equal(label('a'), 'שם מלא'); assert.equal(label('b'), 'שם ושם משפחה');
assert.equal(J(c.getResponse('intake', id('a'))).answers.f_sleep, '7 שעות');
assert.deepEqual(J(c.getResponse('intake', id('b'))).answers.f_test_new, ['א', 'ג']);
d = J(c.keepSeparate([A, B])); assert(d.athletes.every((a) => !a.matches.length));
d = J(c.joinAthletes([B, A])); assert.equal(d.athletes.length, 2);
assert.equal(d.athletes[0].id, A); assert.equal(d.athletes[0].name, 'דנה ב'); assert.equal(d.forms[0].responses.filter((x) => x.athleteId === A).length, 2);
d = J(c.deleteResponse('intake', id('c'))); assert.equal(d.forms[0].responses.length, 2); assert.equal(d.athletes.length, 2);
d = J(c.deleteAthlete(A)); assert.equal(d.forms[0].responses.length, 0); assert.deepEqual(d.athletes.map((a) => a.id), [C]);
assert(!JSON.stringify(Object.values(r.files).map((f) => Object.entries(f.sheets).filter(([n]) => n !== 'Versions').map(([, x]) => x.g))).includes('דנה'));
assert.throws(() => c.deleteAthlete('')); for (const bad of [[], [C], [C, 'x'], [C, C]]) assert.throws(() => c.joinAthletes(bad)); assert.equal(J(c.getStudio()).athletes.length, 1);
// the receiver still works after deletions
assert.equal(r.post({ formId: 'intake', version: 1, submissionId: id('d'), extra: '', answers: { f_name: 'x', f_birth: '1990-01-31', f_phones: '0500000000', f_email: 'a@b.co', f_limits: 'אין', f_main_goal: 'x' } }).ok, true);
assert.equal(J(c.getStudio()).forms[0].responses.length, 1);
for (const v of ['', 'other@example.com']) { c.visitor = v; for (const f of ['getStudio', 'getResponse', 'deleteResponse', 'deleteAthlete', 'joinAthletes', 'keepSeparate', 'archiveForm', 'restoreForm', 'deleteForm']) assert.throws(() => c[f]('intake', id('d')), /No access/); }
assert.deepEqual(Object.keys(c).filter((k) => typeof c[k] === 'function' && !k.endsWith('_')).sort(), ['archiveForm', 'deleteAthlete', 'deleteForm', 'deleteResponse', 'doGet', 'getResponse', 'getStudio', 'joinAthletes', 'keepSeparate', 'restoreForm', 'setup']);
// three records of one person become one
c.visitor = undefined;
const { r: r3, s: s3 } = require('./scenario.cjs')();
r3.post({ formId: 'intake', version: 1, submissionId: id('e'), extra: '', answers: { f_name: 'דנה ג', f_birth: '1990-01-31', f_phones: '0500000000', f_email: 'new@example.com', f_limits: 'אין', f_main_goal: 'x' } });
const three = J(s3.ctx.getStudio()).athletes.filter((a) => a.matches.length); assert.equal(three.length, 3);
d = J(s3.ctx.joinAthletes(three.map((a) => a.id))); assert.equal(d.athletes.length, 2); assert.equal(d.forms[0].responses.filter((x) => x.athleteId === A).length, 3); assert(d.athletes.every((a) => !a.matches.length));
// archive, restore and delete a form
{
  const { r, s } = require('./scenario.cjs')(), c = s.ctx, find = (d, x) => d.forms.find((f) => f.id === x);
  const send = (x) => r.post({ formId: 'intake', version: 1, submissionId: id(x), extra: '', answers: { f_name: 'x', f_birth: '1990-01-31', f_phones: '0500000000', f_email: 'a@b.co', f_limits: 'אין', f_main_goal: 'x' } });
  const isOpen = (x) => { delete r.cache['closed-forms']; return J(r.ctx.doGet({ parameter: { form: x } })).open; };
  assert.equal(isOpen('intake'), true); assert.deepEqual(J(r.ctx.doGet()), { ok: true }); assert.deepEqual(J(r.ctx.doGet({ parameter: { form: '../x' } })), { ok: true });
  let d = J(c.archiveForm('intake')); assert.equal(find(d, 'intake').status, 'archived'); assert.equal(find(d, 'intake').canRestore, true); assert.equal(find(d, 'intake').responses.length, 3);
  assert.equal(isOpen('intake'), false); assert.deepEqual(send('e'), { ok: false, error: 'closed' });
  d = J(c.restoreForm('intake')); assert.equal(find(d, 'intake').status, 'published'); assert.equal(isOpen('intake'), true); assert.equal(send('e').ok, true);
  // a form with answers is archived even when deletion is asked for
  d = J(c.deleteForm('intake')); assert.equal(find(d, 'intake').status, 'archived'); assert.equal(find(d, 'intake').responses.length, 4);
  c.restoreForm('intake'); for (const x of ['a', 'b', 'c', 'e']) c.deleteResponse('intake', id(x));
  d = J(c.deleteForm('intake')); assert(!find(d, 'intake')); assert.equal(isOpen('intake'), false); assert.equal(send('f').error, 'closed');
  // a form without answers can be archived, seen there, and returned
  d = J(c.archiveForm('intake')); assert.equal(find(d, 'intake').status, 'archived'); assert.equal(find(d, 'intake').canRestore, true); assert.equal(find(d, 'intake').responses.length, 0); assert.equal(isOpen('intake'), false);
  d = J(c.restoreForm('intake')); assert.equal(find(d, 'intake').status, 'published'); assert.equal(isOpen('intake'), true);
  // a form that has no spreadsheet yet: its row holds a status only, and restoring lets the receiver complete it
  d = J(c.deleteForm('later')); assert(!find(d, 'later')); assert.equal(isOpen('later'), false);
  d = J(c.restoreForm('later')); assert(find(d, 'later')); assert.equal(isOpen('later'), true);
  const rows = r.files.athletes.sheets.Forms.g.length; r.ctx.responsesFile_('later', 'חדש'); assert.equal(r.files.athletes.sheets.Forms.g.length, rows); assert(r.files['created:תשובות - חדש']);
  assert.throws(() => c.archiveForm('nothing'), /Unknown form/); assert.throws(() => c.deleteForm(''), /Unknown form/);
}
// a Forms tab without the status column still works in the studio
{
  const { r, s } = require('./scenario.cjs')(); r.files.athletes.sheets.Forms.g.forEach((x) => x.splice(2));
  assert.equal(J(s.ctx.getStudio()).forms[0].status, 'published'); assert.equal(J(s.ctx.archiveForm('intake')).forms[0].status, 'archived');
}
// who may enter: only people in the list, and only when the page runs as the visitor
{
  const { s } = require('./scenario.cjs')(), c = s.ctx, open = () => { try { c.getStudio(); return true; } catch (e) { assert(/No access/.test(e.message), e.message); return false; } };
  const page = { setTitle() { return this; }, setFaviconUrl(u) { assert(require('fs').existsSync(u.split('/running-forms/')[1])); return this; }, addMetaTag() { return this; } };
  c.HtmlService = { createHtmlOutput: () => 'denied', createHtmlOutputFromFile: () => page };
  c.visitor = 'helper@example.com'; assert.equal(open(), true); assert.equal(c.doGet(), page);
  assert.equal(J(c.archiveForm('intake')).forms.find((f) => f.id === 'intake').status, 'archived');
  c.runsAs = 'owner@example.com'; assert.equal(open(), false); c.runsAs = undefined;
  for (const v of ['other@example.com', 'elper@example.com', 'helper@example.com.evil.co', '']) { c.visitor = v; assert.equal(open(), false); assert.equal(c.doGet(), 'denied'); }
  c.visitor = 'owner@example.com'; assert.equal(open(), true);
  for (const v of ['', undefined]) { s.props.STUDIO_USERS = v; assert.equal(open(), false); c.visitor = ''; assert.equal(open(), false); c.visitor = 'owner@example.com'; }
}
console.log('studio OK');
