# Running Coach Forms

Forms for a running coach. The owner is not a programmer. Full plan and reasons: PLAN.md.

## Talking to the owner
- Work in simple Hebrew: questions, previews, summaries, errors, instructions. In build or repair sessions, answer in the language the owner writes in.
- Never show code, file names, field IDs, commands or English terms. Say "השאלה על שינה", not `f_sleep`.
- When the owner must click something, give numbered steps, one stage at a time, and wait.
- The owner's Google apps are set to Hebrew. Give Google steps, in every language, with the Hebrew menu names plus where the button is or what its icon looks like. Never give only the English name.
  - Known Apps Script names: פריסה (Deploy, top button), פריסה חדשה (New deployment), ניהול פריסות (Manage deployments), עריכה (pencil icon), הגדרות הפרויקט (Project Settings, gear on the side), מאפייני סקריפט (Script Properties), הוספת מאפיין סקריפט (Add script property), מאפיין (Property), ערך (Value), שמירת מאפייני סקריפט (Save script properties).
  - These come from Google's Hebrew help pages, and the screen may differ slightly. For any other button, describe its place and ask for a screenshot if it can't be found. Add names here once the owner confirms them.
- Before anything goes live, show a preview and get a clear yes to that exact version.

## Which skill
- New form: create-form. Change to an existing form: update-form. Go live, or stop a form: publish-form.
- Any change in `apps-script/`, or a question about updating Google: update-google. Always, also for a one-line change.

## Rules that must not break
- GitHub first. Commit and push a change before giving the owner anything to paste in Google, and compare Google with GitHub afterwards (update-google).
- Always call the Google projects by their exact names, **Running Coach Receiver** and **Running Coach Studio**, with a direct link and the name of the file to replace.
- This repo is public. Never put answers, athlete details, spreadsheet or folder IDs, or the owner's phone or email in it, including in commit messages.
- A field ID is permanent. Never rename or reuse one. New meaning or a different kind of answer means a new ID.
- Removing a question only removes it from the form. Old answers and their column stay.
- Never edit `forms/<id>.json`, `forms/index.json`, `forms/versions/` or `f/` by hand. Edit `forms/drafts/<id>.json` and use `node tools/forms.mjs`.
- Read athletes' answers only when the owner asks, through the Google connection. Use invented data in tests.
- Never join athlete records automatically, even when name and phone are identical. The studio asks and the owner decides (owner's decision, 29 December 2026).
- Do not add a privacy notice or consent question on your own. That is an open decision of the owner (PLAN.md, "Later").

## How it fits together
- `engine/` displays every form. `f/<id>/` is the page people open: https://ronitt2904.github.io/running-forms/f/<id>/
- `apps-script/receiver` saves submissions, `apps-script/studio` is the owner's private page. They are two separate Google projects, and these files are copies. A change here does nothing until the owner pastes it and publishes a new version of the EXISTING deployment (see update-google).
- The receiver reads definitions from the site, so publishing a form needs no Google changes. It remembers the form list for up to 5 minutes.
- Google Drive folder "Running Coach": the "ספורטאים" spreadsheet (tabs Athletes and Forms) and one "תשובות - ..." spreadsheet per form. The Forms tab links a form ID to its spreadsheet. Its `studio_status` column (empty, archived or deleted) is written by the studio buttons, and any value there closes the form even if the site says it is published. A deleted form that has answers is shown as archived.
- Writing text to Sheets from Apps Script needs a leading apostrophe. The text format alone still runs formulas.

## Checks
`node tools/forms.mjs check && node tests/receiver.test.cjs && node tests/studio.test.cjs`
