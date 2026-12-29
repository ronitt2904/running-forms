// Form tools. Run from the repo root:
//   node tools/forms.mjs check [id]      check definitions and report changes since the last published version
//   node tools/forms.mjs preview <id>    write preview/<id>.html, a working copy that saves and sends nothing
//   node tools/forms.mjs publish <id>    make the draft live: new version number, frozen copy, page and list entry
//   node tools/forms.mjs archive <id>    stop accepting answers
// Drafts are forms/drafts/<id>.json. Live forms are forms/<id>.json. Files in forms/versions/ never change.
import fs from 'node:fs';
const TYPES = ['text', 'textarea', 'date', 'tel', 'email', 'number', 'radio', 'checkbox', 'yesno'];
const RESERVED = ['submission_id', 'submitted_at', 'athlete_id', 'form_version', 'full_json'];
const FIELD_KEYS = ['id', 'label', 'type', 'required', 'placeholder', 'help', 'options', 'width', 'rows', 'max', 'detail', 'showIf'];
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const live = (id) => `forms/${id}.json`, draft = (id) => `forms/drafts/${id}.json`, frozen = (id, v) => `forms/versions/${id}.v${v}.json`;
const fieldsOf = (d) => d.steps.flatMap((s) => s.fields);
const versionsOf = (id) => fs.readdirSync('forms/versions').map((f) => f.match(/^(.+)\.v(\d+)\.json$/)).filter((m) => m?.[1] === id).map((m) => +m[2]).sort((a, b) => a - b);
const stop = (lines) => { console.error('ERROR\n' + [lines].flat().join('\n')); process.exit(1); };

const themeOf = (d) => d.theme && d.theme !== 'none' ? d.theme : '';
// Forms published before the logo existed may have no theme, but every new or changed form must say.
function check(d, id, needsTheme = true) {
  const errors = [], notes = [], seen = new Map();
  const bad = (m) => errors.push(`${id}: ${m}`);
  if (d.id !== id || !/^[a-z][a-z0-9-]{1,40}$/.test(id)) bad('id must match the file name: lowercase letters, digits, hyphens');
  for (const k of ['title', 'description']) if (!d[k]?.trim()) bad(`missing ${k}`);
  if (!d.steps?.length || !d.athlete || !Array.isArray(d.coachView)) { bad('needs steps, athlete and coachView'); return { errors, notes }; }
  if (needsTheme && !d.theme) bad('missing theme. Use "ronit-tal", or "none" only if the owner asked for a form without the logo');
  if (themeOf(d) && (!/^[a-z][a-z0-9-]*$/.test(d.theme) || !['.css', '.webp', '-icon.png'].every((x) => fs.existsSync(`engine/themes/${d.theme}${x}`)))) bad(`unknown theme ${d.theme}`);
  for (const s of d.steps) {
    if (!s.id || !s.title || !s.shortTitle || !s.fields?.length) bad(`page "${s.title}" needs id, title, shortTitle and fields`);
    for (const f of s.fields || []) {
      if (!/^[a-z][a-z0-9_]{1,40}$/.test(f.id) || RESERVED.includes(f.id) || f.id.endsWith('_detail')) bad(`bad field id ${f.id}`);
      if (seen.has(f.id)) bad(`duplicate field ${f.id}`);
      for (const k of Object.keys(f)) if (!FIELD_KEYS.includes(k)) bad(`${f.id}: unknown key ${k}`);
      if (!f.label?.trim()) bad(`${f.id} has no label`);
      if (!TYPES.includes(f.type)) bad(`${f.id}: unknown type ${f.type}`);
      if (typeof f.required !== 'boolean') bad(`${f.id}: required must be true or false`);
      const choice = ['radio', 'checkbox', 'yesno'].includes(f.type);
      if (choice !== !!f.options) bad(`${f.id}: options belong to choice questions only, and choice questions need them`);
      if (choice && (f.options?.length < 2 || new Set(f.options).size !== f.options?.length)) bad(`${f.id}: needs at least two different options`);
      if (f.detail && (f.type !== 'yesno' || !f.detail.label || !f.detail.when?.every((x) => f.options.includes(x)))) bad(`${f.id}: bad detail`);
      if (f.showIf) {
        const src = seen.get(f.showIf.field);
        if (!src?.options || !f.showIf.equals?.length || !f.showIf.equals.every((x) => src.options.includes(x))) bad(`${f.id}: showIf must point to an earlier choice question and its options`);
      }
      seen.set(f.id, f);
    }
  }
  for (const k of ['name', 'phone']) { const f = seen.get(d.athlete[k]); if (!f?.required || f.showIf) bad(`athlete.${k} must be a required question that is always shown`); }
  if (d.athlete.email && !seen.has(d.athlete.email)) bad('athlete.email points to a missing question');
  for (const x of d.coachView.flatMap((g) => g.fields)) if (!seen.has(x)) bad(`coachView: missing question ${x}`);
  if (JSON.stringify(d).length > 28000) bad('the form is too long to store, split it');
  if (/https?:\/\/docs\.google|spreadsheets\/d\//.test(JSON.stringify(d))) bad('contains a private Google link');

  const vs = versionsOf(id), before = new Map();
  for (const v of vs) for (const f of fieldsOf(read(frozen(id, v)))) before.set(f.id, { ...f, v });
  const last = vs.length ? new Map(fieldsOf(read(frozen(id, vs.at(-1)))).map((f) => [f.id, f])) : new Map();
  for (const [fid, f] of seen) {
    const old = before.get(fid);
    if (!old) { if (vs.length) notes.push(`NEW QUESTION ${fid}: ${f.label}`); continue; }
    if (old.type !== f.type) bad(`${fid} was ${old.type} in version ${old.v}. A different kind of answer needs a new id`);
    if (!last.has(fid)) notes.push(`BROUGHT BACK ${fid}: ${f.label}`);
    if (old.label !== f.label) notes.push(`REWORDED ${fid} (same meaning? otherwise give it a new id): "${old.label}" -> "${f.label}"`);
    if (JSON.stringify(old.options) !== JSON.stringify(f.options)) notes.push(`OPTIONS CHANGED ${fid}: ${old.options} -> ${f.options}`);
    if (old.required !== f.required) notes.push(`${f.required ? 'NOW REQUIRED' : 'NO LONGER REQUIRED'} ${fid}`);
  }
  for (const [fid, f] of last) if (!seen.has(fid)) notes.push(`REMOVED ${fid} (old answers stay): ${f.label}`);
  return { errors, notes };
}
const same = (a, b) => { const x = (d) => JSON.stringify({ ...d, version: 0, status: '' }); return x(a) === x(b); };
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function page(d) {
  const t = escape(d.title), s = escape(d.shareText || d.description.slice(0, 120));
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${t}</title>
<meta name="description" content="${s}">
<meta property="og:type" content="website">
<meta property="og:locale" content="he_IL">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${s}">
<link rel="icon" href="${themeOf(d) ? `../../engine/themes/${d.theme}-icon.png` : 'data:,'}">
<link rel="stylesheet" href="../../engine/form.css">${themeOf(d) ? `\n<link rel="stylesheet" href="../../engine/themes/${d.theme}.css">` : ''}
</head>
<body data-form="${d.id}">
<div id="app"><p class="loading">טוען את הטופס...</p></div>
<noscript><p class="loading">כדי למלא את הטופס צריך להפעיל JavaScript בדפדפן.</p></noscript>
<script src="../../engine/config.js"></script>
<script src="../../engine/form.js"></script>
</body>
</html>
`;
}
function list(d) {
  const all = read('forms/index.json'), entry = { id: d.id, title: d.title, status: d.status, version: d.version };
  const i = all.findIndex((f) => f.id === d.id);
  if (i < 0) all.push(entry); else all[i] = entry;
  write('forms/index.json', all);
}

const [cmd, id] = process.argv.slice(2);
if (cmd === 'check') {
  const drafts = fs.existsSync('forms/drafts') ? fs.readdirSync('forms/drafts').filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [];
  const index = read('forms/index.json'), errors = [];
  for (const e of index) {
    if (id && e.id !== id) continue;
    const d = read(live(e.id));
    for (const k of ['title', 'status', 'version']) if (d[k] !== e[k]) errors.push(`${e.id}: index.json differs on ${k}`);
    if (!fs.existsSync(`f/${e.id}/index.html`)) errors.push(`${e.id}: missing page`);
    if (!fs.existsSync(frozen(e.id, d.version)) || !same(read(frozen(e.id, d.version)), d)) errors.push(`${e.id}: the live file was edited. Put changes in ${draft(e.id)}`);
    errors.push(...check(d, e.id, false).errors);
  }
  for (const x of drafts) {
    if (id && x !== id) continue;
    const r = check(read(draft(x)), x);
    errors.push(...r.errors.map((m) => 'draft ' + m));
    if (r.notes.length) console.log(`Changes in draft ${x}:\n  ` + r.notes.join('\n  '));
  }
  if (id && !index.some((e) => e.id === id) && !drafts.includes(id)) errors.push(`no form called ${id}`);
  if (errors.length) stop(errors);
  console.log(`OK: ${index.length} form(s), ${drafts.length} draft(s)`);
} else if (cmd === 'preview' && id) {
  const d = read(fs.existsSync(draft(id)) ? draft(id) : live(id)), r = check(d, id);
  if (r.errors.length) stop(r.errors);
  const css = fs.readFileSync('engine/form.css', 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, p) => `url(data:font/woff2;base64,${fs.readFileSync('engine/' + p).toString('base64')})`);
  const theme = themeOf(d) ? fs.readFileSync(`engine/themes/${d.theme}.css`, 'utf8') : '';
  const logo = themeOf(d) ? `window.FORMS_LOGO = "data:image/webp;base64,${fs.readFileSync(`engine/themes/${d.theme}.webp`).toString('base64')}";` : '';
  fs.mkdirSync('preview', { recursive: true });
  fs.writeFileSync(`preview/${id}.html`, `<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>תצוגה מקדימה</title>
<style>${css}
${theme}
.preview-bar { padding: 10px 16px; background: #fde68a; text-align: center; font-weight: 700; }</style></head>
<body data-form="${id}"><p class="preview-bar no-print">תצוגה מקדימה. שום דבר לא נשלח ולא נשמר.</p><div id="app"></div>
<script>${logo}window.FORMS_PREVIEW = ${JSON.stringify({ version: 0, ...d }).replace(/</g, '\\u003c')};</script>
<script>${fs.readFileSync('engine/form.js', 'utf8')}</script></body></html>`);
  if (r.notes.length) console.log(r.notes.join('\n'));
  console.log(`preview/${id}.html`);
} else if (cmd === 'publish' && id) {
  if (!fs.existsSync(draft(id)) && !fs.existsSync(live(id))) stop(`no form called ${id}`);
  const d = read(fs.existsSync(draft(id)) ? draft(id) : live(id)), r = check(d, id);
  if (r.errors.length) stop(r.errors);
  const last = versionsOf(id).at(-1) || 0;
  d.status = 'published';
  d.version = last && same(read(frozen(id, last)), d) ? last : last + 1;
  write(live(id), d);
  if (d.version > last) fs.writeFileSync(frozen(id, d.version), JSON.stringify(d));
  fs.mkdirSync(`f/${id}`, { recursive: true });
  fs.writeFileSync(`f/${id}/index.html`, page(d));
  list(d);
  fs.rmSync(draft(id), { force: true });
  console.log(`published ${id} version ${d.version}`);
} else if (cmd === 'archive' && id) {
  const d = read(live(id)); d.status = 'archived'; write(live(id), d); list(d);
  console.log(`archived ${id}`);
} else stop('usage: node tools/forms.mjs check [id] | preview <id> | publish <id> | archive <id>');
