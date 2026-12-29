// Compares the code in a Google Apps Script project with this repo. Reads only, changes nothing.
//   node tools/google-code.mjs <receiver|studio> <file saved from the Google Drive download tool>
// The file is the tool's result: JSON whose "content" is base64 of the exported project
// (export type application/vnd.google-apps.script+json).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [project, path] = process.argv.slice(2);
const FILES = { receiver: ['Code.gs'], studio: ['Code.gs', 'Index.html'] }[project];
if (!FILES || !path) { console.error('usage: node tools/google-code.mjs <receiver|studio> <saved file>'); process.exit(2); }
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8 });
const saved = JSON.parse(fs.readFileSync(path, 'utf8'));
const files = JSON.parse(saved.files ? JSON.stringify(saved) : Buffer.from(saved.content, 'base64').toString('utf8')).files;
const clean = (s) => s.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trim();
let ok = true;
if (git('status', '--porcelain', 'apps-script').trim()) { ok = false; console.log('NOT COMMITTED: apps-script/ has local changes. Commit and push first.'); }
if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) { ok = false; console.log('NOT PUSHED or behind: this copy differs from GitHub.'); }
for (const name of FILES) {
  const html = name.endsWith('.html');
  // The main script file may have a Hebrew name, so script files are matched by type.
  const found = files.filter((f) => html ? f.type === 'html' && f.name === name.slice(0, -5) : f.type === 'server_js');
  const repo = `apps-script/${project}/${name}`;
  if (found.length !== 1) { ok = false; console.log(`${name}: expected one such file in Google, found ${found.length}`); continue; }
  const live = clean(found[0].source);
  if (live === clean(git('show', `HEAD:${repo}`))) { console.log(`${name}: SAME as GitHub`); continue; }
  ok = false;
  const old = git('log', '--format=%H', '--', repo).trim().split('\n').find((c) => clean(git('show', `${c}:${repo}`)) === live);
  console.log(`${name}: DIFFERENT. ` + (old ? 'Google has an older version: ' + git('log', '-1', '--format=%s (%ad)', old).trim() : 'Google has code that was never saved in GitHub. Look at it before replacing it.'));
}
console.log(ok ? 'ALIGNED' : 'NOT ALIGNED');
process.exit(ok ? 0 : 1);
