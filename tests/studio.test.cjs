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
for (const v of ['', 'other@example.com']) { c.visitor = v; for (const f of ['getStudio', 'getResponse', 'deleteResponse', 'deleteAthlete', 'joinAthletes', 'keepSeparate']) assert.throws(() => c[f]('intake', id('d')), /No access/); }
assert.deepEqual(Object.keys(c).filter((k) => typeof c[k] === 'function' && !k.endsWith('_')).sort(), ['deleteAthlete', 'deleteResponse', 'doGet', 'getResponse', 'getStudio', 'joinAthletes', 'keepSeparate', 'setup']);
// three records of one person become one
c.visitor = undefined;
const { r: r3, s: s3 } = require('./scenario.cjs')();
r3.post({ formId: 'intake', version: 1, submissionId: id('e'), extra: '', answers: { f_name: 'דנה ג', f_birth: '1990-01-31', f_phones: '0500000000', f_email: 'new@example.com', f_limits: 'אין', f_main_goal: 'x' } });
const three = J(s3.ctx.getStudio()).athletes.filter((a) => a.matches.length); assert.equal(three.length, 3);
d = J(s3.ctx.joinAthletes(three.map((a) => a.id))); assert.equal(d.athletes.length, 2); assert.equal(d.forms[0].responses.filter((x) => x.athleteId === A).length, 3); assert(d.athletes.every((a) => !a.matches.length));
console.log('studio OK');
