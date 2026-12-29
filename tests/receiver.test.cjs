// Run from the repo root: node tests/receiver.test.cjs
const assert = require('assert'), make = require('./fake-google.cjs');
const g = make();
// A fixed form list, so the test does not depend on which forms are live.
g.ctx.site = { 'forms/index.json': JSON.stringify([{ id: 'intake', title: 'x', status: 'published', version: 1 }]) };
g.ctx.setup();
const id = (c) => c.repeat(32);
const good = { f_name: '=1+1', f_birth: '1990-01-31', f_phones: '0500000000', f_email: 'a@example.com', f_limits: 'אין', f_main_goal: '-5\n@x', f_gps: 'יש', f_gps_detail: 'דגם' };
const send = (over, answers) => g.post({ formId: 'intake', version: 1, submissionId: id('a'), answers: { ...good, ...answers }, extra: '', ...over });
const file = () => g.files[Object.keys(g.files).find((k) => k.startsWith('created:'))];
const R = () => file().sheets.Responses.g, A = () => g.files.athletes.sheets.Athletes.g;
const val = (row, f) => R()[row][R()[0].indexOf(f)];
assert.deepEqual(send(), { ok: true, submissionId: id('a') });
assert.equal(val(2, 'f_name'), '=1+1'); assert.equal(val(2, 'f_phones'), '0500000000'); assert.equal(val(2, 'f_main_goal'), '-5\n@x'); assert.equal(val(2, 'f_gps_detail'), 'דגם');
assert.equal(JSON.parse(val(2, 'full_json')).answers.f_phones, '0500000000');
assert.equal(g.mails.length, 2); assert(!g.mails[1].join().includes('0500000000'));
// a retry updates the same row and sends no second email
send({}, { f_name: 'דנה' }); assert.equal(R().length, 3); assert.equal(A().length, 3); assert.equal(val(2, 'f_name'), 'דנה'); assert.equal(A()[2][1], 'דנה'); assert.equal(g.mails.length, 2);
send({ submissionId: id('b') }); assert.equal(R().length, 4); assert.equal(A().length, 4);
for (const [o, a, e] of [[{ extra: 'x' }, {}, 'invalid'], [{ formId: 'other' }, {}, 'closed'], [{ formId: '../x' }, {}, 'invalid'], [{ version: 7 }, {}, 'invalid'], [{ submissionId: 'x' }, {}, 'invalid'],
  [{}, { f_limits: ' ' }, 'invalid'], [{}, { f_hack: 'x' }, 'invalid'], [{}, { constructor: 'x' }, 'invalid'], [{}, { f_gps: 'x' }, 'invalid'], [{}, { f_name: 'x'.repeat(501) }, 'too_large'], [{}, { f_extra: 'x'.repeat(41000) }, 'too_large']]) {
  assert.deepEqual(send({ submissionId: id('c'), ...o }, a), { ok: false, error: e }, JSON.stringify([o, a]).slice(0, 80));
}
assert.deepEqual(g.post('{'), { ok: false, error: 'invalid' });
assert.equal(R().length, 4);
// columns moved by hand still receive the right values
for (const r of R()) { const x = r[6]; r[6] = r[8]; r[8] = x; }
send({ submissionId: id('d') }); assert.equal(val(4, 'f_phones'), '0500000000'); assert.equal(val(4, 'f_email'), 'a@example.com');
g.ctx.mailFails = true; assert.equal(send({ submissionId: id('e') }).ok, true); assert.equal(R().length, 6);
let last; for (let i = 0; i < 70; i++) last = send(); assert.equal(last.error, 'busy');
console.log('receiver OK');
