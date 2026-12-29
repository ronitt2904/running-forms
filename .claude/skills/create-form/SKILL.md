---
name: create-form
description: Creates a new form for the running coach from a conversation in Hebrew. Use when the owner asks for a new form or questionnaire, for example "תיצור טופס חדש", "אני צריכה שאלון אחרי מרוץ", "בוא נבנה טופס מעקב שבועי", "תכין לי שאלון קצר", or gives a list of questions to turn into a form.
---
# Create a form

Follow CLAUDE.md. Speak simple Hebrew and never show IDs, file names or code.

1. Run `git pull --ff-only`. Look at `forms/index.json` and `forms/drafts/` so you don't duplicate a form.
2. Learn what is needed. Ask only what the owner has not said, at most three questions together:
   - which moment in the coaching it is for, only if the request does not show it. "Who this is for" in CLAUDE.md already answers who fills it in: never ask that
   - what the owner wants to know from it (offer a suggested list of questions to react to)
   - what should stand out at the top in the coach view
   Look at what the existing forms already ask, so an athlete is not asked for the same details again without a reason. Name and phone always repeat, because they link the answers.
   Decide the rest yourself: question kinds, order, what is required. Mention those choices with the preview.
3. Read "The standard format" and "The brand" in CLAUDE.md and the current `forms/intake.json`. The new form follows that format unless the owner asked for something else. Write `forms/drafts/<id>.json` in the same shape, without `version` and `status`:
   - `id`: short English, lowercase with hyphens. It appears in the link, so nothing private.
   - `theme`: always `"ronit-tal"`, the logo and look of the coach, unless the owner asked for a form without it (`"none"`). See "The brand" in CLAUDE.md, also for the tone of the title and description.
   - `title`, `description`, optional `shareText` (one line for the WhatsApp preview).
   - `athlete`: IDs of the name, phone and optional email questions. Name and phone are required in every form, because they link answers to a person.
   - `steps`: one page for a short form, otherwise one topic per page, about 4 to 9 questions. Each has `id`, `shortTitle`, `title`, `description`, `fields`.
   - fields: `id` (English, `f_...`), `label`, `type`, `required`, and optional `placeholder`, `help`, `width: "half"`, `rows` (long text), `max: "today"` (dates), `options`, `detail: {when, label}` (only for `yesno`), `showIf: {field, equals: [...]}`.
   - types: text, textarea, date, tel, email, number, radio (one choice), checkbox (several), yesno (choice with a details box).
   - `coachView`: groups shown at the top of the studio, `[{title, fields}]`.
   Address people the way the existing form does (פרט/י, את/ה). Require only what the coach truly needs. Questions about health are optional unless the owner decides otherwise.
4. Run `node tools/forms.mjs check <id>` and fix every error. Compare the draft with "The standard format" point by point. Then `node tools/forms.mjs preview <id>`, look at it yourself at phone width if a browser is available, and send `preview/<id>.html` to the owner with SendUserFile.
5. Tell the owner in Hebrew what the form asks, what is required, anything that differs from the standard format and why, and that this is only a preview: nothing is sent and nobody can open it yet. Ask what to change. Repeat until the owner is happy.
6. If the owner wants to stop and continue later, commit and push only the draft file, and say that it is saved and not live. Drafts are visible in the public repo.
7. When the owner says yes to going live, use publish-form.
