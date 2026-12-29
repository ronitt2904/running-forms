// Displays any form from its definition in /forms/<id>.json.
(function () {
  'use strict';
  var root = document.getElementById('app');
  var formId = document.body.dataset.form;
  var preview = window.FORMS_PREVIEW; // A definition to show without saving or sending anything.
  var KEY = 'running-forms:' + formId;
  var LIMITS = { textarea: 3000, other: 500, total: 40000 };
  var ERRORS = {
    closed: 'הטופס הזה כבר לא מקבל תשובות. כדאי לפנות לרונית.',
    too_large: 'התשובות ארוכות מדי. אפשר לקצר כמה מהן ולנסות שוב.',
    busy: 'יש עומס כרגע. כדאי לנסות שוב בעוד כמה דקות.',
    invalid: 'אחת התשובות לא התקבלה. כדאי לעבור על הטופס ולנסות שוב.',
    network: 'לא הצלחנו לקבל אישור שהתשובות נשמרו. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.'
  };
  var def, view, state, sentCopy, draftSaved = true;

  // ---------- small helpers ----------
  function el(tag, props) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null || v === false) return;
      if (k === 'text') node.textContent = v;
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    });
    Array.prototype.slice.call(arguments, 2).flat().forEach(function (c) { if (c) node.append(c); });
    return node;
  }
  function newId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fresh() { return { submissionId: newId(), answers: {}, step: 0 }; }
  function load() {
    if (preview) return null;
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.submissionId && s.answers && typeof s.answers === 'object') return s;
    } catch (e) { /* no usable draft */ }
    return null;
  }
  function save() {
    if (preview) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); draftSaved = true; } catch (e) { draftSaved = false; }
  }
  function clearDraft() { try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ } }

  // ---------- answers ----------
  function raw(id) { return state.answers[id]; }
  function isEmpty(v) { return Array.isArray(v) ? !v.length : !String(v || '').trim(); }
  function visible(f) {
    if (!f.showIf) return true;
    var v = raw(f.showIf.field);
    return f.showIf.equals.some(function (x) { return Array.isArray(v) ? v.indexOf(x) >= 0 : v === x; });
  }
  function needsDetail(f) { return f.type === 'yesno' && f.detail && f.detail.when.indexOf(raw(f.id)) >= 0; }
  function check(f) {
    if (!visible(f)) return '';
    var v = raw(f.id);
    if (isEmpty(v)) return f.required ? (f.options ? 'נא לבחור תשובה' : 'נא למלא את השדה הזה') : '';
    v = String(v).trim();
    if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'כתובת המייל לא נראית תקינה';
    if (f.type === 'tel' && v.replace(/\D/g, '').length < 9) return 'מספר הטלפון קצר מדי';
    if (f.type === 'number' && !isFinite(Number(v))) return 'נא לכתוב מספר';
    if (f.type === 'date' && !/^(19|20)\d\d-\d\d-\d\d$/.test(v)) return 'התאריך לא נראה תקין';
    if (f.max === 'today' && v > today()) return 'התאריך לא יכול להיות בעתיד';
    return '';
  }
  function firstBadStep(until) {
    for (var i = 0; i < until; i++) if (def.steps[i].fields.some(check)) return i;
    return -1;
  }
  function payload() {
    var out = {};
    def.steps.forEach(function (s) {
      s.fields.forEach(function (f) {
        if (!visible(f) || isEmpty(raw(f.id))) return;
        out[f.id] = Array.isArray(raw(f.id)) ? raw(f.id) : String(raw(f.id)).trim();
        if (needsDetail(f) && !isEmpty(raw(f.id + '_detail'))) out[f.id + '_detail'] = String(raw(f.id + '_detail')).trim();
      });
    });
    return out;
  }
  function display(f, answers) {
    var v = answers[f.id];
    if (isEmpty(v)) return '';
    if (Array.isArray(v)) return v.join(', ');
    if (f.type === 'date') return v.split('-').reverse().join('.');
    return answers[f.id + '_detail'] ? v + ' (' + answers[f.id + '_detail'] + ')' : v;
  }

  // ---------- fields ----------
  function setError(box, f, message) {
    box.classList.toggle('bad', !!message);
    var p = box.querySelector('.error');
    p.textContent = message;
    p.hidden = !message;
    box.querySelectorAll('[data-main]').forEach(function (i) {
      if (message) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    });
  }
  function changed(f, box, value) {
    state.answers[f.id] = value;
    save();
    if (box.classList.contains('bad')) setError(box, f, check(f));
    refreshVisibility();
  }
  function refreshVisibility() {
    def.steps[state.step].fields.forEach(function (f) {
      var box = document.getElementById('box-' + f.id);
      if (!box) return;
      box.hidden = !visible(f);
      var d = box.querySelector('.detail');
      if (d) d.hidden = !needsDetail(f);
    });
  }
  function labelText(f) {
    return [f.label, f.required ? el('span', { class: 'star', 'aria-hidden': 'true', text: ' *' }) : null];
  }
  function field(f) {
    var error = el('p', { class: 'error', id: 'err-' + f.id, hidden: true });
    var help = f.help ? el('p', { class: 'help', id: 'help-' + f.id, text: f.help }) : null;
    var described = (f.help ? 'help-' + f.id + ' ' : '') + 'err-' + f.id;
    var box, cls = 'field' + (f.width === 'half' ? ' half' : '');
    if (f.options) {
      var multi = f.type === 'checkbox';
      box = el('fieldset', { class: cls, id: 'box-' + f.id, 'aria-describedby': described }, el('legend', { class: 'label' }, labelText(f)), help);
      box.append(el('div', { class: 'choices' }, f.options.map(function (opt) {
        var cur = raw(f.id);
        var input = el('input', {
          type: multi ? 'checkbox' : 'radio', name: f.id, value: opt, 'data-main': true, required: f.required && !multi,
          checked: multi ? Array.isArray(cur) && cur.indexOf(opt) >= 0 : cur === opt,
          onchange: function () {
            changed(f, box, multi ? Array.from(box.querySelectorAll('[data-main]:checked'), function (i) { return i.value; }) : opt);
          }
        });
        return el('label', { class: 'choice' }, input, el('span', { text: opt }));
      })));
      if (f.detail) {
        box.append(el('div', { class: 'detail' },
          el('label', { class: 'label', for: f.id + '_detail', text: f.detail.label }),
          el('input', { class: 'input', id: f.id + '_detail', type: 'text', maxlength: LIMITS.other, value: raw(f.id + '_detail'), oninput: function (e) { state.answers[f.id + '_detail'] = e.target.value; save(); } })));
      }
    } else {
      var long = f.type === 'textarea';
      var auto = def.athlete.name === f.id ? 'name' : def.athlete.phone === f.id ? 'tel' : def.athlete.email === f.id ? 'email' : 'off';
      var props = {
        class: 'input' + (f.type === 'email' || f.type === 'tel' ? ' ltr' : ''), id: f.id, 'data-main': true, placeholder: f.placeholder,
        required: f.required, 'aria-describedby': described, autocomplete: auto,
        oninput: function (e) { changed(f, box, e.target.value); },
        onchange: function (e) { changed(f, box, e.target.value); }
      };
      if (long) { props.rows = f.rows || 3; props.maxlength = LIMITS.textarea; }
      else {
        props.type = f.type === 'number' ? 'text' : f.type;
        if (f.type === 'number') props.inputmode = 'decimal';
        if (f.type === 'date') { props.min = '1900-01-01'; props.max = f.max === 'today' ? today() : '2099-12-31'; }
        else props.maxlength = LIMITS.other;
      }
      var input = el(long ? 'textarea' : 'input', props);
      input.value = raw(f.id) || '';
      box = el('div', { class: cls, id: 'box-' + f.id }, el('label', { class: 'label', for: f.id }, labelText(f)), help, input);
    }
    box.append(error);
    return box;
  }

  // ---------- screens ----------
  function header(progress) {
    var total = def.steps.length, now = state.step;
    var logo = def.theme && def.theme !== 'none' ? el('img', { class: 'logo', src: window.FORMS_LOGO || '../../engine/themes/' + def.theme + '.webp', alt: 'רונית טל, מאמנת הריצה שלך', width: 960, height: 556, style: 'max-width:100%;height:auto' }) : null;
    var head = el('header', { class: 'head' }, el('div', { class: 'head-top' }, logo, el('h1', { text: def.title }),
      now === 0 && view === 'step' ? el('p', { class: 'intro', text: def.description }) : null));
    if (!progress) return head;
    var pct = Math.round((now + 1) / total * 100);
    var fill = el('i'); fill.style.width = pct + '%';
    head.append(el('nav', { class: 'progress', 'aria-label': 'שלבי הטופס' },
      el('div', { class: 'progress-row' }, el('span', { text: 'שלב ' + (now + 1) + ' מתוך ' + total }), el('b', { text: pct + '%' })),
      el('div', { class: 'bar', 'aria-hidden': 'true' }, fill),
      el('ol', { class: 'dots' }, def.steps.map(function (s, i) {
        return el('li', null, el('button', { type: 'button', class: i < now ? 'done' : '', 'aria-current': i === now ? 'step' : null, 'aria-label': 'שלב ' + (i + 1) + ': ' + s.title, onclick: function () { jump(i); } },
          el('span', { text: i < now ? '✓' : i + 1 }), el('small', { text: s.shortTitle })));
      }))));
    return head;
  }
  function footer() {
    return el('footer', { class: 'foot' },
      el('span', { text: draftSaved ? 'הטיוטה נשמרת במכשיר הזה עד לשליחה.' : 'הדפדפן לא מאפשר לשמור טיוטה, כדאי לסיים בלי לסגור את העמוד.' }),
      el('button', { type: 'button', class: 'link', text: 'ניקוי כל התשובות', onclick: confirmClear }));
  }
  function show(name, note) {
    view = name;
    var card = el('main', { class: 'card' });
    var shell = el('div', { class: 'shell' }, header(name === 'step' && def.steps.length > 1), card);
    if (name === 'step') stepScreen(card, note);
    if (name === 'review') reviewScreen(card);
    if (name === 'done') doneScreen(card); else shell.append(footer());
    root.replaceChildren(shell);
    if (name === 'step') refreshVisibility();
    window.scrollTo(0, 0);
    var h = card.querySelector('h2');
    if (h) h.focus({ preventScroll: true });
  }
  function go(name, step, note) {
    state.step = step; save();
    show(name, note);
    remember('pushState', { view: name, step: step });
  }
  function remember(how, value) {
    try { history[how](value, ''); } catch (e) { /* previews may run where history is blocked */ }
  }
  function jump(target) {
    if (target > state.step) {
      if (!validateStep()) return;
      var bad = firstBadStep(target);
      if (bad >= 0) { go('step', bad); validateStep(); return; }
    }
    go('step', target);
  }
  function validateStep() {
    var first = null;
    def.steps[state.step].fields.forEach(function (f) {
      var message = check(f), box = document.getElementById('box-' + f.id);
      setError(box, f, message);
      if (message && !first) first = box;
    });
    if (first) {
      first.querySelector('[data-main]').focus({ preventScroll: true });
      first.scrollIntoView({ block: 'center' });
    }
    return !first;
  }
  function stepScreen(card, note) {
    var s = def.steps[state.step], last = state.step === def.steps.length - 1;
    // Runs on click, not on submit, because some embedded viewers block form submission. Enter also triggers it.
    function next(e) {
      e.preventDefault();
      if (!validateStep()) return;
      if (!last) return go('step', state.step + 1);
      var bad = firstBadStep(def.steps.length);
      if (bad >= 0) { go('step', bad); validateStep(); } else go('review', state.step);
    }
    var form = el('form', { novalidate: true, onsubmit: function (e) { e.preventDefault(); } },
      el('div', { class: 'step-head' }, el('h2', { tabindex: '-1', text: s.title }), el('p', { text: s.description })),
      note ? el('p', { class: 'note', role: 'status', text: note }) : null,
      el('div', { class: 'fields' }, s.fields.map(field)),
      el('div', { class: 'nav' },
        state.step ? el('button', { type: 'button', class: 'btn', text: 'הקודם', onclick: function () { go('step', state.step - 1); } }) : null,
        el('button', { type: 'submit', onclick: next, class: 'btn main', text: last ? 'מעבר לסיכום' : 'הבא' })));
    card.append(form);
  }
  function summary(answers) {
    return el('div', { class: 'summary' }, def.steps.map(function (s) {
      return el('section', null, el('h3', { text: s.title }), el('dl', null, s.fields.filter(visible).map(function (f) {
        var v = display(f, answers);
        return el('div', null, el('dt', { text: f.label }), el('dd', { class: v ? '' : 'empty', dir: 'auto', text: v || 'לא צוין' }));
      })));
    }));
  }
  function asText(answers) {
    return def.title + '\n' + def.steps.map(function (s) {
      return '\n' + s.title + '\n' + s.fields.filter(visible).map(function (f) { return f.label + ': ' + (display(f, answers) || 'לא צוין'); }).join('\n');
    }).join('\n');
  }
  function copyButton(answers) {
    var b = el('button', { type: 'button', class: 'btn', text: 'העתקת התשובות', onclick: async function () {
      var ok = false, text = asText(answers);
      try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
        var t = el('textarea', { class: 'trap', readonly: true }); t.value = text;
        document.body.append(t); t.select();
        try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        t.remove();
      }
      b.textContent = ok ? 'התשובות הועתקו' : 'ההעתקה לא הצליחה';
      setTimeout(function () { b.textContent = 'העתקת התשובות'; }, 3000);
    } });
    return b;
  }
  function reviewScreen(card) {
    var answers = payload();
    var trap = el('input', { type: 'text', name: 'extra_code', tabindex: '-1', autocomplete: 'off' });
    var status = el('div', { role: 'status' });
    var sendBtn = el('button', { type: 'button', class: 'btn send', text: 'שליחת השאלון', onclick: submit });
    var backBtn = el('button', { type: 'button', class: 'btn', text: 'חזרה לעריכה', onclick: function () { go('step', state.step); } });
    card.append(
      el('div', { class: 'step-head' }, el('h2', { tabindex: '-1', text: 'סיכום לפני שליחה' }), el('p', { text: 'השאלון עוד לא נשלח. אפשר לעבור על התשובות, לתקן, ואז ללחוץ על "שליחת השאלון" בתחתית העמוד.' })),
      summary(answers), el('div', { class: 'trap', 'aria-hidden': 'true' }, trap), status,
      el('div', { class: 'nav' }, backBtn, sendBtn));

    async function submit() {
      var body = JSON.stringify({ formId: def.id, version: def.version, submissionId: state.submissionId, answers: answers, extra: trap.value });
      if (body.length > LIMITS.total) return failed('too_large');
      sendBtn.disabled = backBtn.disabled = true;
      sendBtn.textContent = 'שולח...';
      status.replaceChildren(el('div', { class: 'status', text: 'שולח את התשובות. זה יכול לקחת כמה שניות, נא לא לסגור את העמוד.' }));
      var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 60000), reply;
      if (preview) reply = { ok: true, submissionId: state.submissionId };
      else try {
        // A string body goes out as text/plain, so the browser sends no preflight request.
        var res = await fetch(window.FORMS_CONFIG.receiver, { method: 'POST', body: body, signal: ctrl.signal });
        reply = await res.json();
      } catch (e) { reply = { ok: false, error: 'network' }; }
      clearTimeout(timer);
      if (reply.ok !== true || reply.submissionId !== state.submissionId) return failed(reply.error);
      sentCopy = answers;
      clearDraft();
      show('done');
      remember('replaceState', { view: 'done' });
    }
    function failed(code) {
      sendBtn.disabled = backBtn.disabled = false;
      sendBtn.textContent = 'ניסיון נוסף';
      status.replaceChildren(el('div', { class: 'status fail' },
        el('h3', { text: 'השליחה לא הושלמה' }),
        el('p', { text: ERRORS[code] || 'משהו השתבש בשמירה. אפשר לנסות שוב.' }),
        el('p', { text: 'התשובות שלך עדיין כאן. אפשר גם להעתיק אותן ולשלוח בהודעה.' }),
        el('div', { class: 'actions' }, copyButton(answers))));
      status.scrollIntoView({ block: 'center' });
    }
  }
  function doneScreen(card) {
    card.append(
      el('div', { class: 'success no-print' }, el('h2', { tabindex: '-1', text: 'השאלון נשלח בהצלחה' }), el('p', { text: 'התשובות נשמרו. תודה על הזמן שהשקעת.' }), el('p', { text: 'רוצה לשמור עותק? זה הזמן, אחרי סגירת העמוד התשובות לא יופיעו כאן.' }),
        el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn main', text: 'הדפסה או שמירה כ-PDF', onclick: function () { window.print(); } }), copyButton(sentCopy))),
      el('div', { class: 'print-only' }, el('h2', { text: def.title }), summary(sentCopy)));
  }
  function confirmClear() {
    var d = el('dialog', { 'aria-labelledby': 'clear-title' }, el('h2', { id: 'clear-title', text: 'למחוק את כל התשובות?' }), el('p', { text: 'כל מה שמילאת יימחק מהמכשיר הזה, ואי אפשר לשחזר.' }),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn danger', text: 'מחיקת התשובות', onclick: function () { d.close(); clearDraft(); state = fresh(); go('step', 0); } }),
        el('button', { type: 'button', class: 'btn', text: 'ביטול', onclick: function () { d.close(); } })));
    d.addEventListener('close', function () { d.remove(); });
    document.body.append(d); d.showModal();
  }
  window.addEventListener('popstate', function (e) {
    if (!def || view === 'done') return;
    var s = e.state || { view: 'step', step: 0 };
    state.step = Math.min(s.step || 0, def.steps.length - 1);
    show(s.view === 'review' && firstBadStep(def.steps.length) < 0 ? 'review' : 'step');
  });

  // ---------- start ----------
  function message(text, retry) {
    root.replaceChildren(el('div', { class: 'loading' }, el('p', { text: text }), retry ? el('div', { class: 'actions', style: 'justify-content:center' }, el('button', { type: 'button', class: 'btn main', text: 'ניסיון נוסף', onclick: start })) : null));
  }
  // A browser may still remember a page from before the form had its look, so the page alone is not enough.
  function loadTheme() {
    if (preview || !def.theme || def.theme === 'none' || document.querySelector('link[href$="/themes/' + def.theme + '.css"]')) return;
    return new Promise(function (done) {
      document.head.append(el('link', { rel: 'stylesheet', href: '../../engine/themes/' + def.theme + '.css', onload: done, onerror: done }));
      setTimeout(done, 4000);
    });
  }
  async function start() {
    if (preview) def = Object.assign({}, preview, { status: 'published' });
    else try {
      var res = await fetch('../../forms/' + formId + '.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      def = await res.json();
    } catch (e) { return message('לא הצלחנו לטעון את הטופס. כדאי לבדוק את החיבור לאינטרנט.', true); }
    if (def.status !== 'published') return message('הטופס הזה לא פעיל כרגע.');
    await loadTheme();
    var draft = load();
    state = draft || fresh();
    state.step = Math.max(0, Math.min(state.step || 0, def.steps.length - 1));
    // Drop choices that no longer exist in this version of the form.
    def.steps.forEach(function (s) { s.fields.forEach(function (f) {
      if (!f.options) return;
      var v = state.answers[f.id];
      if (f.type === 'checkbox') state.answers[f.id] = Array.isArray(v) ? v.filter(function (x) { return f.options.indexOf(x) >= 0; }) : [];
      else if (f.options.indexOf(v) < 0) delete state.answers[f.id];
    }); });
    document.title = def.title;
    var resumed = draft && Object.keys(payload()).length;
    remember('replaceState', { view: 'step', step: state.step });
    show('step', resumed ? 'המשכנו מהמקום שבו הפסקת. התשובות הקודמות נשמרו.' : '');
  }
  // The owner can close a form in the studio. If the question fails, the form stays open and the receiver decides on sending.
  async function askIfOpen() {
    if (preview) return;
    try {
      var res = await fetch(window.FORMS_CONFIG.receiver + '?form=' + encodeURIComponent(formId));
      if ((await res.json()).open !== false || view === 'done') return;
      def = null;
      message('הטופס הזה לא פעיל כרגע.');
    } catch (e) { /* the form stays open */ }
  }
  start().then(function () { if (def && def.status === 'published') askIfOpen(); });
})();
