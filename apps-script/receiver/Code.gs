// Running Coach - receiver. Saves form submissions. It never returns stored data.
// Script Properties (never in this file): ATHLETES_SHEET_ID. setup() adds OWNER_EMAIL.
// After changing this code: Deploy > Manage deployments > edit > New version. Never a new deployment.

var SITE = 'https://ronitt2904.github.io/running-forms/forms/';
var MAX_BODY = 40000;
var MAX_PER_HOUR = 60;
var TZ = 'Asia/Jerusalem';
var META = [
  ['submission_id', 'מזהה שליחה'], ['submitted_at', 'מועד השליחה'], ['athlete_id', 'מזהה ספורטאי'],
  ['form_version', 'גרסת הטופס'], ['full_json', 'השליחה המלאה']
];
var ATHLETE = [
  ['athlete_id', 'מזהה ספורטאי'], ['name', 'שם'], ['phone', 'טלפון'],
  ['email', 'אימייל'], ['created_at', 'נוצר בתאריך'], ['status', 'סטטוס']
];
// studio_status is written by the studio: archived or deleted means the form is closed.
var FORMS = [['form_id', 'טופס'], ['spreadsheet_id', 'קובץ התשובות'], ['studio_status', 'מצב בסטודיו']];
var VERSION = [['version', 'גרסה'], ['definition', 'הגדרת הטופס'], ['saved_at', 'נשמר בתאריך']];

// ---------- Run once by hand, and again after changing permissions ----------
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ATHLETES_SHEET_ID')) throw new Error('חסר ערך ATHLETES_SHEET_ID במאפייני הסקריפט');
  props.setProperty('OWNER_EMAIL', Session.getEffectiveUser().getEmail());
  props.deleteProperty('TEST_SHEET_ID');
  checkTextStorage_();
  table_(athletesFile_(), 'Athletes', ATHLETE);
  table_(athletesFile_(), 'Forms', FORMS);
  var forms = fetchJson_('index.json');
  if (!forms) throw new Error('לא ניתן לקרוא את רשימת הטפסים מהאתר');
  forms.filter(function (f) { return f.status === 'published'; }).forEach(function (f) {
    var def = definition_(f.id, f.version);
    var file = responsesFile_(f.id, def.title);
    responsesTable_(file, def);
    table_(file, 'Versions', VERSION);
  });
  mail_('המערכת מוכנה לקבל טפסים', 'ההתקנה הסתיימה וכל הבדיקות עברו. השלב הבא: פרסום הגרסה החדשה.');
}

function checkTextStorage_() {
  var file = athletesFile_();
  var old = file.getSheetByName('selfcheck');
  if (old) file.deleteSheet(old);
  var sheet = file.insertSheet('selfcheck');
  try {
    var samples = ['=1+1', '+972500000000', '-5', '@name', '0500000000', "'quoted", '2026-01-31', 'TRUE', '1/2', 'שורה\nשורה'];
    sheet.getRange(1, 1, 1, samples.length).setValues([samples.map(text_)]);
    SpreadsheetApp.flush();
    var back = sheet.getRange(1, 1, 1, samples.length).getValues()[0];
    samples.forEach(function (s, i) {
      if (back[i] !== s) throw new Error('בדיקת שמירת הטקסט נכשלה: ' + s + ' נשמר כ-' + back[i]);
    });
  } finally {
    file.deleteSheet(sheet);
  }
}

// ---------- Web address ----------
// The form page asks whether the owner closed the form in the studio. Only open or closed is returned.
function doGet(e) {
  var id = e && e.parameter && e.parameter.form;
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(id || '')) return reply_({ ok: true });
  try {
    var cache = CacheService.getScriptCache(), closed = cache.get('closed-forms');
    if (!closed) {
      closed = JSON.stringify(closedForms_());
      cache.put('closed-forms', closed, 60);
    }
    return reply_({ ok: true, open: JSON.parse(closed).indexOf(id) < 0 });
  } catch (err) {
    console.error(err.stack || err);
    return reply_({ ok: false, error: 'server' });
  }
}
function closedForms_() {
  var forms = table_(athletesFile_(), 'Forms', FORMS), last = forms.sheet.getLastRow();
  if (last < 3) return [];
  return forms.sheet.getRange(3, 1, last - 2, forms.ids.length).getValues()
    .filter(function (r) { return r[forms.ids.indexOf('form_id')] && r[forms.ids.indexOf('studio_status')]; })
    .map(function (r) { return String(r[forms.ids.indexOf('form_id')]); });
}

function doPost(e) {
  var result;
  try {
    result = receive_(e);
  } catch (err) {
    console.error(err.publicCode || err.stack || err);
    return reply_({ ok: false, error: err.publicCode || 'server' });
  }
  if (result.isNew) {
    try {
      mail_('טופס חדש מ' + result.name, result.name + ' מילא/ה את הטופס "' + result.formTitle + '".');
    } catch (err) {
      console.error(err); // The answers are already saved, so a failed email is not a failed submission.
    }
  }
  return reply_({ ok: true, submissionId: result.id });
}

function receive_(e) {
  var body = e && e.postData && e.postData.contents;
  if (!body) reject_('invalid');
  if (body.length > MAX_BODY) reject_('too_large');
  var data;
  try { data = JSON.parse(body); } catch (err) { reject_('invalid'); }
  if (!data || typeof data !== 'object' || data.extra) reject_('invalid');
  if (!/^[a-z][a-z0-9-]{1,40}$/.test(data.formId) || !/^[a-f0-9]{32}$/.test(data.submissionId)) reject_('invalid');
  if (typeof data.version !== 'number' || data.version % 1 !== 0 || data.version < 1 || data.version > 9999) reject_('invalid');
  countRequest_();

  var forms = fetchJson_('index.json');
  if (!forms) throw new Error('Form list is unavailable');
  var entry = forms.filter(function (f) { return f.id === data.formId; })[0];
  if (!entry || entry.status !== 'published' || closedForms_().indexOf(data.formId) >= 0) reject_('closed');
  var def = definition_(data.formId, data.version);
  var answers = validate_(def, data.answers);

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) reject_('busy');
  try {
    var isNew = save_(def, data.submissionId, answers);
    return { id: data.submissionId, isNew: isNew, name: oneLine_(answers[def.athlete.name]), formTitle: def.title };
  } finally {
    lock.releaseLock();
  }
}

function countRequest_() {
  var cache = CacheService.getScriptCache();
  var key = 'count-' + Math.floor(Date.now() / 3600000);
  var n = Number(cache.get(key) || 0) + 1;
  if (n > MAX_PER_HOUR) reject_('busy');
  cache.put(key, String(n), 3700);
}

// ---------- Validation ----------
function validate_(def, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) reject_('invalid');
  var out = {}, known = {};
  def.steps.forEach(function (step) {
    step.fields.forEach(function (f) {
      known[f.id] = true;
      if (f.detail) known[f.id + '_detail'] = true;
      if (!visible_(f, out)) return;
      var v = input[f.id];
      if (f.type === 'checkbox') {
        if (v === undefined) v = [];
        if (!Array.isArray(v) || v.some(function (x) { return f.options.indexOf(x) < 0; })) reject_('invalid');
        if (!v.length) { if (f.required) reject_('invalid'); return; }
        out[f.id] = f.options.filter(function (x) { return v.indexOf(x) >= 0; });
        return;
      }
      v = clean_(v, f.type === 'textarea' ? 3000 : 500);
      if (!v) { if (f.required) reject_('invalid'); return; }
      if (f.options && f.options.indexOf(v) < 0) reject_('invalid');
      if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) reject_('invalid');
      if (f.type === 'tel' && v.replace(/\D/g, '').length < 9) reject_('invalid');
      if (f.type === 'number' && !isFinite(Number(v))) reject_('invalid');
      if (f.type === 'date' && !/^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)) reject_('invalid');
      out[f.id] = v;
      if (f.detail && f.detail.when.indexOf(v) >= 0) {
        var d = clean_(input[f.id + '_detail'], 500);
        if (d) out[f.id + '_detail'] = d;
      }
    });
  });
  Object.keys(input).forEach(function (k) { if (known[k] !== true) reject_('invalid'); });
  return out;
}
function visible_(f, answers) {
  if (!f.showIf) return true;
  var v = answers[f.showIf.field];
  return f.showIf.equals.some(function (x) { return Array.isArray(v) ? v.indexOf(x) >= 0 : v === x; });
}
function clean_(v, max) {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') reject_('invalid');
  v = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  if (v.length > max) reject_('too_large');
  return v;
}

// ---------- Form definitions, read from the public site ----------
function definition_(id, version) {
  var def = fetchJson_('versions/' + id + '.v' + version + '.json');
  if (!def) reject_('invalid');
  if (def.id !== id || def.version !== version) throw new Error('Definition does not match its name');
  return def;
}
function fetchJson_(path) {
  var cache = CacheService.getScriptCache();
  var text = cache.get('def:' + path);
  if (!text) {
    var res = UrlFetchApp.fetch(SITE + path, { muteHttpExceptions: true });
    if (res.getResponseCode() === 404) return null;
    if (res.getResponseCode() !== 200) throw new Error('Site answered ' + res.getResponseCode());
    text = res.getContentText('UTF-8');
    if (text.length < 30000) cache.put('def:' + path, text, 300);
  }
  return JSON.parse(text);
}

// ---------- Saving ----------
function save_(def, submissionId, answers) {
  var file = responsesFile_(def.id, def.title);
  var responses = responsesTable_(file, def);
  var row = findRow_(responses, 'submission_id', submissionId);
  var isNew = !row;
  var now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
  // A repeated submission ID is a retry: update the same row, keep its athlete and time.
  var athleteId = isNew ? 'ath-' + submissionId.slice(0, 12) : String(cell_(responses, row, 'athlete_id'));
  var time = isNew ? now : String(cell_(responses, row, 'submitted_at'));

  saveAthlete_(def, athleteId, answers, now);
  saveVersion_(file, def, now);

  var json = JSON.stringify({ submissionId: submissionId, formId: def.id, version: def.version, submittedAt: time, answers: answers });
  var record = {};
  fieldColumns_(def).forEach(function (c) {
    var v = answers[c[0]];
    record[c[0]] = Array.isArray(v) ? v.join(', ') : v;
  });
  record.submission_id = submissionId;
  record.submitted_at = time;
  record.athlete_id = athleteId;
  record.form_version = String(def.version);
  record.full_json = json;
  row = write_(responses, row, record);
  SpreadsheetApp.flush();
  if (cell_(responses, row, 'submission_id') !== submissionId || cell_(responses, row, 'full_json') !== json) {
    throw new Error('Saved row does not match the submission');
  }
  return isNew;
}

function saveAthlete_(def, athleteId, answers, now) {
  var table = table_(athletesFile_(), 'Athletes', ATHLETE);
  var row = findRow_(table, 'athlete_id', athleteId);
  var record = { name: answers[def.athlete.name], phone: answers[def.athlete.phone], email: answers[def.athlete.email] };
  if (!row) { record.athlete_id = athleteId; record.created_at = now; record.status = 'חדש'; }
  write_(table, row, record);
}

function saveVersion_(file, def, now) {
  var table = table_(file, 'Versions', VERSION);
  if (findRow_(table, 'version', String(def.version))) return;
  write_(table, 0, { version: String(def.version), definition: JSON.stringify(def), saved_at: now });
}

// ---------- Spreadsheets. Row 1 holds field IDs, row 2 holds Hebrew labels ----------
function athletesFile_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('ATHLETES_SHEET_ID'));
}
function responsesFile_(formId, title) {
  var forms = table_(athletesFile_(), 'Forms', FORMS);
  var row = findRow_(forms, 'form_id', formId);
  var saved = row ? String(cell_(forms, row, 'spreadsheet_id')) : '';
  if (saved) return SpreadsheetApp.openById(saved);
  var file = SpreadsheetApp.create('תשובות - ' + title);
  write_(forms, row, { form_id: formId, spreadsheet_id: file.getId() });
  return file;
}
function fieldColumns_(def) {
  var out = [];
  def.steps.forEach(function (s) {
    s.fields.forEach(function (f) {
      out.push([f.id, f.label]);
      if (f.detail) out.push([f.id + '_detail', f.detail.label]);
    });
  });
  return out;
}
function responsesTable_(file, def) { return table_(file, 'Responses', META.concat(fieldColumns_(def))); }

// Opens a tab, creating it and any missing columns. Existing columns are never moved.
function table_(file, name, columns) {
  var sheet = file.getSheetByName(name) || file.insertSheet(name);
  var width = sheet.getLastColumn();
  var ids = width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(String) : [];
  var missing = columns.filter(function (c) { return ids.indexOf(c[0]) < 0; });
  if (missing.length) {
    var need = width + missing.length;
    if (sheet.getMaxColumns() < need) sheet.insertColumnsAfter(sheet.getMaxColumns(), need - sheet.getMaxColumns());
    sheet.getRange(1, width + 1, 2, missing.length).setValues([
      missing.map(function (c) { return text_(c[0]); }), missing.map(function (c) { return text_(c[1]); })
    ]);
    if (!width) {
      sheet.setFrozenRows(2);
      sheet.setRightToLeft(true);
      if (name === 'Responses') sheet.hideColumns(5);
    }
    sheet.getRange(1, 1, 2, need).setFontWeight('bold');
    ids = ids.concat(missing.map(function (c) { return c[0]; }));
  }
  return { sheet: sheet, ids: ids };
}
function findRow_(table, id, value) {
  var last = table.sheet.getLastRow();
  if (last < 3) return 0;
  var col = table.sheet.getRange(3, table.ids.indexOf(id) + 1, last - 2, 1).getValues();
  for (var i = 0; i < col.length; i++) if (String(col[i][0]) === value) return i + 3;
  return 0;
}
function cell_(table, row, id) { return table.sheet.getRange(row, table.ids.indexOf(id) + 1).getValue(); }

// Writes by field ID. row 0 adds a row. Columns that are not in the record keep their value.
function write_(table, row, record) {
  var sheet = table.sheet;
  var values = row ? sheet.getRange(row, 1, 1, table.ids.length).getValues()[0] : table.ids.map(function () { return ''; });
  if (!row) {
    row = Math.max(sheet.getLastRow(), 2) + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  }
  values = values.map(function (old, i) {
    var id = table.ids[i];
    return text_(record.hasOwnProperty(id) ? record[id] : old);
  });
  sheet.getRange(row, 1, 1, values.length).setValues([values]);
  return row;
}
// The leading apostrophe makes Sheets keep the value as plain text and is not part of the value.
function text_(v) { return v === undefined || v === null || v === '' ? '' : "'" + v; }

// ---------- Small helpers ----------
function oneLine_(v) { return String(v || '').replace(/\s+/g, ' ').slice(0, 80); }
function mail_(subject, body) {
  MailApp.sendEmail(PropertiesService.getScriptProperties().getProperty('OWNER_EMAIL'), subject, body);
}
function reject_(code) { var err = new Error(code); err.publicCode = code; throw err; }
function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
