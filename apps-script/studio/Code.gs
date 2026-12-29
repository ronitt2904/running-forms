// Running Coach - studio. Private page for the owner and the people she allows.
// Deploy with "Execute as: User accessing the web app" and "Who has access: Anyone with a Google account".
// Two things must both be true to see anything: the visitor is in STUDIO_USERS, and the visitor's own Google account can open the spreadsheets.
// Script Properties (never in this file): ATHLETES_SHEET_ID, and STUDIO_USERS with the allowed emails, separated by commas.
// After changing this code: Deploy > Manage deployments > edit > New version. Never a new deployment.

var SITE = 'https://ronitt2904.github.io/running-forms/';

// Run once by hand to approve permissions and check the connection.
function setup() {
  var data = JSON.parse(getStudio());
  console.log('הסטודיו מחובר. טפסים: ' + data.forms.length + ', ספורטאים: ' + data.athletes.length);
}

function doGet() {
  if (!isAllowed_()) return HtmlService.createHtmlOutput('<p dir="rtl">אין גישה לעמוד הזה. צריך להיכנס עם חשבון גוגל מורשה.</p>');
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('הסטודיו')
    .setFaviconUrl(SITE + 'engine/themes/ronit-tal-icon.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// An empty or missing list lets nobody in. The page must also run as the visitor, so Drive permissions apply to that person.
function isAllowed_() {
  var visitor = Session.getActiveUser().getEmail();
  var allowed = String(PropertiesService.getScriptProperties().getProperty('STUDIO_USERS') || '').toLowerCase().split(/[\s,;]+/);
  return !!visitor && visitor === Session.getEffectiveUser().getEmail() && allowed.indexOf(visitor.toLowerCase()) >= 0;
}
function requireAccess_() { if (!isAllowed_()) throw new Error('No access'); }

// ---------- Reading ----------
function getStudio() {
  requireAccess_();
  var index = fetchIndex_();
  var known = {};
  var forms = index.map(function (f) {
    known[f.id] = true;
    return { id: f.id, title: f.title, status: f.status, version: f.version, url: SITE + 'f/' + f.id + '/', responses: [] };
  });
  var files = formFiles_();
  Object.keys(files).forEach(function (id) {
    if (!known[id]) forms.push({ id: id, title: '', status: 'archived', version: '', url: '', responses: [] });
  });
  forms.forEach(function (form) {
    if (!files[form.id]) return;
    var file = SpreadsheetApp.openById(files[form.id]);
    var defs = definitions_(file);
    if (!form.title) form.title = (latest_(defs) || {}).title || form.id;
    form.responses = responses_(file).map(function (r) {
      var def = defs[r.form_version];
      return {
        id: r.submission_id, time: r.submitted_at, athleteId: r.athlete_id, version: r.form_version,
        name: (def && r[def.athlete.name]) || 'ללא שם'
      };
    }).sort(function (a, b) { return a.time < b.time ? 1 : a.time > b.time ? -1 : 0; });
  });
  // A deleted form that still has answers is shown as archived, so answers can never disappear from view.
  var marks = marks_();
  forms = forms.filter(function (form) { return marks[form.id] !== 'deleted' || form.responses.length; });
  forms.forEach(function (form) {
    if (!marks[form.id]) return;
    form.canRestore = form.status === 'published';
    form.status = 'archived';
  });
  return JSON.stringify({ forms: forms, athletes: athletes_() });
}

function getResponse(formId, submissionId) {
  requireAccess_();
  var file = openForm_(formId);
  var found = responses_(file).filter(function (r) { return r.submission_id === submissionId; })[0];
  if (!found) return JSON.stringify({ missing: true });
  var defs = definitions_(file);
  var full = JSON.parse(found.full_json);
  return JSON.stringify({
    id: submissionId, formId: formId, athleteId: found.athlete_id, time: found.submitted_at,
    answers: full.answers, def: defs[found.form_version], coachView: (latest_(defs) || {}).coachView || []
  });
}

function athletes_() {
  var list = read_(athletesFile_(), 'Athletes').rows.filter(function (a) { return a.athlete_id; });
  var phones = {};
  list.forEach(function (a) { phones[a.athlete_id] = phones_(a.phone); });
  return list.map(function (a) {
    var skip = split_(a.not_same);
    return {
      id: a.athlete_id, name: a.name || 'ללא שם', phone: a.phone, email: a.email, created: a.created_at,
      matches: list.filter(function (b) {
        return b.athlete_id !== a.athlete_id && skip.indexOf(b.athlete_id) < 0 && split_(b.not_same).indexOf(a.athlete_id) < 0 &&
          phones[a.athlete_id].some(function (p) { return phones[b.athlete_id].indexOf(p) >= 0; });
      }).map(function (b) { return b.athlete_id; })
    };
  });
}

// Phone numbers in one comparable form. One answer may hold several numbers.
function phones_(text) {
  var out = [];
  String(text || '').split(/[^\d+\-\s().]+/).forEach(function (part) {
    var d = part.replace(/\D/g, '').replace(/^(00)?972/, '').replace(/^(?=[1-9])/, '0');
    if (d.length > 10) out = out.concat(d.match(/0\d{9}/g) || []);
    else if (d.length >= 9) out.push(d);
  });
  return out;
}

// ---------- Changes ----------
function deleteResponse(formId, submissionId) {
  requireAccess_();
  clearRows_(openForm_(formId), 'Responses', 'submission_id', submissionId);
  return getStudio();
}

// The status in the Forms tab closes a form. The receiver checks it on every submission.
function archiveForm(formId) { return markForm_(formId, 'archived'); }
function restoreForm(formId) { return markForm_(formId, ''); }
// Deletes a form nobody answered. If an answer arrived in the meantime, the form is archived instead.
function deleteForm(formId) { return markForm_(formId, 'deleted'); }
function markForm_(formId, mark) {
  requireAccess_();
  var files = formFiles_();
  if (!files.hasOwnProperty(formId) && !fetchIndex_().some(function (f) { return f.id === formId; })) throw new Error('Unknown form');
  if (mark === 'deleted' && files.hasOwnProperty(formId) && responses_(SpreadsheetApp.openById(files[formId])).length) mark = 'archived';
  var table = read_(athletesFile_(), 'Forms');
  addColumn_(table, 'studio_status', 'מצב בסטודיו');
  var row = table.rows.filter(function (r) { return r.form_id === formId; })[0];
  var at = row ? row.row_ : Math.max(table.sheet.getLastRow(), 2) + 1;
  if (!row) setCell_(table, at, 'form_id', formId);
  setCell_(table, at, 'studio_status', mark);
  SpreadsheetApp.flush();
  return getStudio();
}

function deleteAthlete(athleteId) {
  requireAccess_();
  if (!athleteId) throw new Error('Missing athlete');
  var files = formFiles_();
  Object.keys(files).forEach(function (id) { clearRows_(SpreadsheetApp.openById(files[id]), 'Responses', 'athlete_id', athleteId); });
  clearRows_(athletesFile_(), 'Athletes', 'athlete_id', athleteId);
  return getStudio();
}

// Several records of one person become one. The oldest ID stays, with the newest contact details.
function joinAthletes(ids) {
  requireAccess_();
  var table = read_(athletesFile_(), 'Athletes');
  var group = pick_(table, ids).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
  var keep = group[0], drop = group.slice(1), files = formFiles_();
  var dropIds = drop.map(function (a) { return a.athlete_id; });
  Object.keys(files).forEach(function (id) {
    var t = read_(SpreadsheetApp.openById(files[id]), 'Responses');
    t.rows.forEach(function (r) { if (dropIds.indexOf(r.athlete_id) >= 0) setCell_(t, r.row_, 'athlete_id', keep.athlete_id); });
  });
  ['name', 'phone', 'email'].forEach(function (k) {
    var newest = drop.filter(function (a) { return a[k]; }).pop();
    if (newest) setCell_(table, keep.row_, k, newest[k]);
  });
  SpreadsheetApp.flush();
  dropIds.forEach(function (id) { clearRows_(athletesFile_(), 'Athletes', 'athlete_id', id); });
  return getStudio();
}

function keepSeparate(ids) {
  requireAccess_();
  var table = read_(athletesFile_(), 'Athletes');
  var group = pick_(table, ids);
  addColumn_(table, 'not_same', 'לא אותו אדם');
  group.forEach(function (a, i) {
    var others = group.slice(i + 1).map(function (b) { return b.athlete_id; });
    if (others.length) setCell_(table, a.row_, 'not_same', split_(a.not_same).concat(others).join(','));
  });
  SpreadsheetApp.flush();
  return getStudio();
}
function pick_(table, ids) {
  var group = table.rows.filter(function (a) { return a.athlete_id && ids.indexOf(a.athlete_id) >= 0; });
  if (!Array.isArray(ids) || ids.length < 2 || group.length !== ids.length) throw new Error('Athletes not found');
  return group;
}

// ---------- Spreadsheets. Row 1 holds field IDs, row 2 holds Hebrew labels ----------
function athletesFile_() {
  var id = PropertiesService.getScriptProperties().getProperty('ATHLETES_SHEET_ID');
  if (!id) throw new Error('חסר ערך ATHLETES_SHEET_ID במאפייני הסקריפט');
  return SpreadsheetApp.openById(id);
}
function formFiles_() {
  var out = {};
  read_(athletesFile_(), 'Forms').rows.forEach(function (r) { if (r.form_id && r.spreadsheet_id) out[r.form_id] = r.spreadsheet_id; });
  return out;
}
function marks_() {
  var out = {};
  read_(athletesFile_(), 'Forms').rows.forEach(function (r) { if (r.form_id && r.studio_status) out[r.form_id] = r.studio_status; });
  return out;
}
function openForm_(formId) {
  var files = formFiles_();
  if (!files.hasOwnProperty(formId)) throw new Error('Unknown form');
  return SpreadsheetApp.openById(files[formId]);
}
function responses_(file) { return read_(file, 'Responses').rows.filter(function (r) { return r.submission_id; }); }
function definitions_(file) {
  var out = {};
  read_(file, 'Versions').rows.forEach(function (r) { if (r.version) out[r.version] = JSON.parse(r.definition); });
  return out;
}
function latest_(defs) {
  return defs[Object.keys(defs).sort(function (a, b) { return b - a; })[0]];
}
function read_(file, name) {
  var sheet = file.getSheetByName(name);
  if (!sheet || !sheet.getLastRow()) return { sheet: sheet, ids: [], rows: [] };
  var values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getValues();
  var ids = values[0].map(String);
  return {
    sheet: sheet, ids: ids,
    rows: values.slice(2).map(function (v, i) {
      var row = { row_: i + 3 };
      ids.forEach(function (id, c) { row[id] = String(v[c]); });
      return row;
    })
  };
}
function addColumn_(table, id, label) {
  if (table.ids.indexOf(id) >= 0) return;
  var col = table.ids.length + 1;
  if (table.sheet.getMaxColumns() < col) table.sheet.insertColumnsAfter(table.sheet.getMaxColumns(), 1);
  table.sheet.getRange(1, col, 2, 1).setValues([[id], [label]]);
  table.ids.push(id);
}
function setCell_(table, row, id, value) {
  table.sheet.getRange(row, table.ids.indexOf(id) + 1).setValues([[value ? "'" + value : '']]);
}
// Rows are emptied, not removed: removing would move other rows while the receiver may be writing to them.
function clearRows_(file, name, id, value) {
  if (!value) throw new Error('Missing value');
  var table = read_(file, name);
  table.rows.forEach(function (r) {
    if (r[id] === value) table.sheet.getRange(r.row_, 1, 1, table.ids.length).clearContent();
  });
  SpreadsheetApp.flush();
}

function split_(v) { return v ? String(v).split(',') : []; }
function fetchIndex_() {
  var res = UrlFetchApp.fetch(SITE + 'forms/index.json', { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return []; // Saved answers stay available even if the site is down.
  return JSON.parse(res.getContentText('UTF-8'));
}
