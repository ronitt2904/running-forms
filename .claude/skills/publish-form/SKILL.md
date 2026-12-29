---
name: publish-form
description: Makes a running coach form or its changes live, gives the link, or stops a form from accepting answers. Use for requests such as "תפרסם את הטופס", "תעלה את השינויים", "אפשר לשלוח את זה לאנשים?", "מה הקישור לטופס", "תסגור את הטופס", "תפסיק לקבל תשובות".
---
# Publish a form

Follow CLAUDE.md. Speak simple Hebrew and never show IDs, file names or code.

If the owner only wants the link of a published form, give it: https://ronitt2904.github.io/running-forms/f/<id>/

## Publish
1. The owner must have seen a preview of this exact draft and said yes. Asking to publish something not yet previewed is not enough: send the preview first (`node tools/forms.mjs preview <id>`) and ask.
2. New form only: prepare its spreadsheet, if the Google Drive and Sheets tools are connected.
   - Find the "Running Coach" folder and the "ספורטאים" spreadsheet in it. In the Forms tab (columns form_id, spreadsheet_id, data from row 3) see whether the form is already listed.
   - If not, create a spreadsheet named "תשובות - <title>" in that folder and add a row with the form ID and the spreadsheet ID in the first empty row.
   - Do not create tabs or columns. The receiver does that. Never write these IDs in the repo.
   - Without the Google tools, continue: the receiver creates the spreadsheet with the first answer, in the main Drive area and not in the folder. Tell the owner.
3. `git pull --ff-only`, `node tools/forms.mjs publish <id>`, then the checks in CLAUDE.md. Stop on any error.
4. Commit and push to main. The message says what changed in the form, nothing personal.
5. Wait about a minute and fetch `https://ronitt2904.github.io/running-forms/forms/index.json` until it shows the new version. Only then say that it is live. If it does not appear after a few minutes, say so plainly.
6. Give the link. A new form may refuse answers for about 5 minutes after it goes live, so suggest waiting before sending it. Suggest one test with invented details.

## Stop accepting answers
Explain that the link will show "הטופס הזה לא פעיל כרגע" and that existing answers stay in the studio. After a yes: `node tools/forms.mjs archive <id>`, checks, commit, push, confirm on the site. To reopen, publish again.

The owner can also do this alone in the studio: a form with answers gets "העברה לארכיון" and can be returned with "החזרה לפעילות", and a form without answers gets "מחיקת הטופס". That does not change the repo. If a published form does not accept answers, look at the `studio_status` column in the Forms tab. Clear it only after the owner says to reopen the form.
