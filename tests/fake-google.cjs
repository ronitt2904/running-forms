// Stand-in for the Google services, for testing the receiver on a computer.
const fs = require('fs'), vm = require('vm');
module.exports = function (project = 'receiver', files = {}) {
  const props = { ATHLETES_SHEET_ID: 'athletes', STUDIO_USERS: 'owner@example.com, Helper@example.com' }, mails = [], cache = {};
  const parse = (v) => typeof v !== 'string' ? v : v[0] === "'" ? v.slice(1) : v[0] === '=' ? 'FORMULA' : v !== '' && isFinite(v) ? Number(v) : v;
  function sheet(name) {
    const g = [];
    const s = {
      name, g, getName: () => name, getMaxRows: () => 1000, getMaxColumns: () => 200,
      getLastRow: () => { for (let i = g.length; i; i--) if ((g[i - 1] || []).some((x) => x !== '' && x !== undefined)) return i; return 0; },
      getLastColumn: () => Math.max(0, ...g.map((r) => (r || []).reduce((m, x, i) => x !== '' && x !== undefined ? i + 1 : m, 0))),
      setFrozenRows() {}, setRightToLeft() {}, hideColumns() {}, insertRowsAfter() {}, insertColumnsAfter() {},
      getRange: (r, c, n = 1, w = 1) => ({
        getValues: () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => (g[r - 1 + i] || [])[c - 1 + j] ?? '')),
        getValue: () => (g[r - 1] || [])[c - 1] ?? '',
        setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { (g[r - 1 + i] ||= [])[c - 1 + j] = parse(x); })); return this; },
        setFontWeight() { return this; },
        clearContent() { for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) if (g[r - 1 + i]) g[r - 1 + i][c - 1 + j] = ''; }
      })
    };
    return s;
  }
  const file = (id) => files[id] ||= { id, sheets: {}, getId: () => id, getSheetByName(n) { return this.sheets[n] || null; }, insertSheet(n) { return this.sheets[n] = sheet(n); }, deleteSheet(s) { delete this.sheets[s.name]; } };
  const ctx = {
    console: { error() {}, log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    Session: { getActiveUser: () => ({ getEmail: () => ctx.visitor ?? 'owner@example.com' }), getEffectiveUser: () => ({ getEmail: () => ctx.runsAs ?? ctx.visitor ?? 'owner@example.com' }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    SpreadsheetApp: { openById: file, create: (t) => file('created:' + t), flush() {} },
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 19).replace('T', ' ') },
    MailApp: { sendEmail: (to, s, b) => { if (ctx.mailFails) throw new Error('mail'); mails.push([s, b]); } },
    UrlFetchApp: { fetch: (u) => { const p = u.replace(/^.*\/running-forms\//, ''); if (ctx.site?.[p]) return { getResponseCode: () => 200, getContentText: () => ctx.site[p] }; const ok = fs.existsSync(p); return { getResponseCode: () => ok ? 200 : 404, getContentText: () => fs.readFileSync(p, 'utf8') }; } },
    ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => t }) }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(`apps-script/${project}/Code.gs`, 'utf8'), ctx);
  return { ctx, files, mails, cache, props, post: (o) => JSON.parse(ctx.doPost({ postData: { contents: typeof o === 'string' ? o : JSON.stringify(o) } })) };
};
