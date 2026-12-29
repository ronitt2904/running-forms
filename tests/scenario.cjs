// Invented data: three submissions, with a changed form between them.
const fs = require('fs'), make = require('./fake-google.cjs');
module.exports = function () {
  const r = make(), s = make('studio', r.files);
  // A fixed form list, so the test does not depend on which forms are live.
  r.ctx.site = { 'forms/index.json': JSON.stringify([{ id: 'intake', title: 'x', status: 'published', version: 1 }]) };
  r.ctx.setup();
  const base = { f_name: 'דנה בדיקה', f_birth: '1990-01-31', f_phones: '050-0000000', f_email: 'a@example.com', f_limits: '<img src=x onerror="window.hacked=1">', f_main_goal: 'מרתון', f_goal_date: '2027-03-01', f_sleep: '7 שעות', f_gps: 'יש', f_gps_detail: 'דגם' };
  const send = (c, v, a) => r.post({ formId: 'intake', version: v, submissionId: c.repeat(32), extra: '', answers: { ...base, ...a } });
  const replies = [send('a', 1)];
  const d = JSON.parse(fs.readFileSync('forms/versions/intake.v1.json', 'utf8'));
  d.version = 2;
  d.steps[2].fields = d.steps[2].fields.filter((f) => f.id !== 'f_sleep');
  d.steps[2].fields.push({ id: 'f_test_new', label: 'שאלה חדשה לבדיקה', type: 'checkbox', required: false, options: ['א', 'ב', 'ג'] });
  d.steps[0].fields[0].label = 'שם ושם משפחה';
  const ix = [{ id: 'intake', title: d.title, status: 'published', version: 2 }, { id: 'later', title: 'טופס טיוטה', status: 'draft', version: 1 }];
  r.ctx.site = s.ctx.site = { 'forms/index.json': JSON.stringify(ix), 'forms/versions/intake.v2.json': JSON.stringify(d) };
  for (const k in r.cache) delete r.cache[k];
  replies.push(send('b', 2, { f_sleep: undefined, f_name: 'דנה ב', f_phones: '+972 50 000 0000 / 03-0000000', f_test_new: ['א', 'ג'] }));
  replies.push(send('c', 1, { f_name: 'יוסי ניסיון', f_phones: '0520000001' }));
  return { r, s, replies };
};
