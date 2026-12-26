// Checks every form definition. Run from the repo root: node tools/check-forms.mjs [--freeze]
// --freeze writes forms/versions/<id>.v<N>.json for published forms. Frozen files never change.
import fs from 'node:fs';
const TYPES = ['text', 'textarea', 'date', 'tel', 'email', 'number', 'radio', 'checkbox', 'yesno'];
const RESERVED = ['submission_id', 'submitted_at', 'athlete_id', 'form_version', 'full_json'];
const errors = [];
const index = JSON.parse(fs.readFileSync('forms/index.json', 'utf8'));
for (const entry of index) {
  const fail = (m) => errors.push(`${entry.id}: ${m}`);
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(entry.id)) fail('bad form id');
  const def = JSON.parse(fs.readFileSync(`forms/${entry.id}.json`, 'utf8'));
  for (const k of ['id', 'title', 'status', 'version']) if (def[k] !== entry[k]) fail(`index.json differs on ${k}`);
  if (!['draft', 'published', 'archived'].includes(def.status)) fail('bad status');
  const seen = new Set();
  const fields = def.steps.flatMap((s) => s.fields);
  for (const f of fields) {
    if (!/^[a-z][a-z0-9_]*$/.test(f.id) || RESERVED.includes(f.id) || f.id.endsWith('_detail')) fail(`bad field id ${f.id}`);
    if (seen.has(f.id)) fail(`duplicate field ${f.id}`);
    if (!f.label) fail(`${f.id} has no label`);
    if (!TYPES.includes(f.type)) fail(`${f.id} has unknown type ${f.type}`);
    if (['radio', 'checkbox', 'yesno'].includes(f.type) && !(f.options?.length > 1)) fail(`${f.id} needs options`);
    if (f.showIf && !seen.has(f.showIf.field)) fail(`${f.id} depends on a later or missing field`);
    seen.add(f.id);
  }
  for (const id of [...Object.values(def.athlete), ...def.coachView.flatMap((g) => g.fields)]) if (!seen.has(id)) fail(`unknown field ${id}`);
  if (!fs.existsSync(`f/${def.id}/index.html`)) fail('missing page in f/');
  if (def.status === 'published') {
    const path = `forms/versions/${def.id}.v${def.version}.json`;
    const text = JSON.stringify(def);
    if (text.length > 45000) fail('definition is too long for one spreadsheet cell');
    if (fs.existsSync(path)) { if (fs.readFileSync(path, 'utf8') !== text) fail(`changed without raising the version (${path})`); }
    else if (process.argv.includes('--freeze') && !errors.length) fs.writeFileSync(path, text);
    else fail(`missing ${path}, run with --freeze`);
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`OK: ${index.length} form(s)`);
