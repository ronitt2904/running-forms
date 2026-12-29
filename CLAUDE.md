# Running Coach Forms

Forms for a running coach. The owner is not a programmer. Full plan and reasons: PLAN.md.

## Who this is for
Ronit Tal is a running coach. She coaches people one by one, and the forms are her tool for that.
- The people who fill in the forms are her athletes: people who want her to coach them, and people she already coaches (ספורטאים, מתאמנים, רצים). Take this as given and never ask who fills in a form, unless the request clearly names someone else.
- They are not coaches. She does not run a program for coaches. In a request, "מאמנים" almost always means "מתאמנים" (one missing letter), and "תוכנית המתאמנים" or "תוכנית" is the personal training plan she builds for each athlete. Read it that way, and say the understanding in half a sentence instead of asking.
- Forms serve one of these moments: getting to know someone before the coaching starts, building or updating the training plan, following training week by week, before or after a race, returning from injury or a break, and feedback or summary of a period. Work out the moment from the request. Ask only if two moments are equally likely.
- She uses the answers to build a safe plan that fits the person: goal, experience, current training, health limits, availability, and what helps or gets in the way.
- Ronit writes herself, and someone who helps her may write too. Address the writer in the gender they use in their own messages.

## Talking to the owner
- Work in simple Hebrew: questions, previews, summaries, errors, instructions. In build or repair sessions, answer in the language the owner writes in.
- Never show code, file names, field IDs, commands or English terms. Say "השאלה על שינה", not `f_sleep`. The one exception is what the owner must find on the screen: the exact Google project names, the file to replace, links.
- When the owner must click something, give numbered steps, one stage at a time, and wait.
- The owner's Google apps are set to Hebrew. Give Google steps, in every language, with the Hebrew menu names plus where the button is or what its icon looks like. Never give only the English name.
  - Known Apps Script names: פריסה (Deploy, top button), פריסה חדשה (New deployment), ניהול פריסות (Manage deployments), עריכה (pencil icon), הגדרות הפרויקט (Project Settings, gear on the side), מאפייני סקריפט (Script Properties), הוספת מאפיין סקריפט (Add script property), מאפיין (Property), ערך (Value), שמירת מאפייני סקריפט (Save script properties).
  - These come from Google's Hebrew help pages, and the screen may differ slightly. For any other button, describe its place and ask for a screenshot if it can't be found. Add names here once the owner confirms them.
- Before anything goes live, show a preview and get a clear yes to that exact version.

## Which skill
- New form: create-form. Change to an existing form: update-form. Go live, or stop a form: publish-form.
- Any change in `apps-script/`, or a question about updating Google: update-google. Always, also for a one-line change.

## Questions about the system itself
Two Claude documents in Hebrew, private to the owner's account:
- How it all works, in plain words with a drawing: [איך כל זה עובד, בפשטות](https://claude.ai/artifact/6Xf3BAh4qiMot9grF7isCe). For "תסביר לי איך כל זה עובד", "איפה זה נשמר", "מה זה GitHub", "מי רואה את התשובות" and the like.
- How to use it day by day: [מדריך: השאלונים והסטודיו](https://claude.ai/artifact/YBARsrFBdePw7pRAS2g7EY). For "איך שולחים שאלון", "איך מאחדים", "איך מוחקים" and the like.
Answer the question itself in two or three simple sentences, then give the link. Use the same comparison as the document: a small clinic with a desk (the site), a clerk (Receiver), a locked cabinet (Google Drive) and a private room (the studio). Do not write a new explanation document. When the system changes so that a document is no longer right, offer to update it.

## Every chat
- The owner may have other chats open on this project. Run `git pull --ff-only` before each change, not only at the start. If the push is refused, pull, look at what changed, and check that both changes still work. Never force a push.
- Do not rely on memory of an earlier chat or on what the owner thinks is live. Look: GitHub for the code, the site for published forms, update-google for the Google projects.
- Say what is really done. "Saved in GitHub", "pasted in Google" and "published" are three different things. Name the one you checked.
- When a change is only partly finished, end with the one next step the owner must do.
- When the owner corrects how you work or decides something lasting, add it to this file or to the right skill in the same turn, push it, and say in one Hebrew sentence that it will apply in new chats too. Do not save one-time requests. Replace an outdated rule instead of adding a second one.

## The brand
The coach is Ronit Tal (רונית טל, "מאמנת הריצה שלך"). Unless the owner says otherwise for a specific form, every form carries her logo and look:
- Every form definition has `"theme": "ronit-tal"`: the logo at the top, navy and teal, forward-leaning headings and the road curve. `"theme": "none"` only when the owner asks for a form without it. The logo file and styles are in `engine/themes/`. Never redraw, recolor, crop or stretch the logo. The one exception is the small browser tab icon (`ronit-tal-icon.png`), which shows only the runner (owner's decision, 29 December 2026).
- The words should feel like the logo too: warm, personal, moving forward, about the athlete's own way and pace (הדרך שלך, הקצב שלך, ההצלחה שלך). Short and natural, not slogans in every line. Questions stay plain, and questions about health, injury or difficulty stay calm.
- Forms speak about Ronit as a woman (המאמנת).
- A form that needs something the look does not have gets it in the same colors and style, in the theme file, so all forms stay alike.
- Check the preview for this: logo sharp and complete at 360 px width, text readable, buttons clear.

## The standard format
The live new athlete form ("שאלון ספורטאי חדש והצבת יעד", `forms/intake.json`) is the model for every new form, unless the owner asks for something else for that form (owner's decision, 29 December 2026). Read its current version before building, because it may have changed. Take its format, not its questions:
- Opening: logo, title, and a short warm paragraph saying why we ask and how it helps the athlete.
- Pages by topic, each with a short name for the progress bar, a clear title and one line of explanation. From the second page on, phones get the small header with the logo beside the title. A form of up to about 12 quick questions stays on one page without a progress bar, like "שאלון אחרי מירוץ".
- Personal details first and free notes last ("משהו נוסף שכדאי שנדע"). Goal and difficult subjects come after the easy facts.
- Name, phone and other short facts side by side at half width. Open questions at full width.
- Example text inside the fields, in the same style ("למשל: ...", "פרט/י ..."), and gender-neutral wording (את/ה, תענה/י).
- Few required questions. Where "none" is a real answer, a help line says what to write.
- Summary page before sending, then the confirmation. The engine does this, so do not build it into the form.
- Coach view starts with limits, injuries and medication when the form asks about them, then goal or result, then what the coach needs for planning.
If the owner asks for a different format, change only that form. Ask before changing the standard itself.

## Changing the studio or how a form looks
- Show pictures or a working preview with invented data, at phone and computer width, before asking the owner to update anything.
- Make the next action a clear button. Plain grey text is not enough to show that something needs attention (owner's feedback).
- Collect several changes into one Google update when the owner has more requests coming.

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
- `studio/index.html` is the short address of the studio, https://ronitt2904.github.io/running-forms/studio/ (owner's decision, 29 December 2026). It only forwards to the existing deployment, so its address must stay the same. The studio's Google access settings protect it, not the address.
- Who can open the studio: the emails in the Script Property STUDIO_USERS of Running Coach Studio, and only if the "Running Coach" folder is shared with them as editor, because the studio runs as the visitor. To add or remove someone, change both. Every one of them has full access, including deleting. Never write their emails in the repo.
- Every answers spreadsheet must be inside the "Running Coach" folder. One outside it makes the studio fail for everyone but the owner.
- The receiver reads definitions from the site, so publishing a form needs no Google changes. It remembers the form list for up to 5 minutes.
- Google Drive folder "Running Coach": the "ספורטאים" spreadsheet (tabs Athletes and Forms) and one "תשובות - ..." spreadsheet per form. The Forms tab links a form ID to its spreadsheet. Its `studio_status` column (empty, archived or deleted) is written by the studio buttons, and any value there closes the form even if the site says it is published. A deleted form that has answers is shown as archived.
- Writing text to Sheets from Apps Script needs a leading apostrophe. The text format alone still runs formulas.

## Checks
`node tools/forms.mjs check && node tests/receiver.test.cjs && node tests/studio.test.cjs`

## Still open before the first real athlete
Remove a line when it is done. Remind the owner only when asked what is left, or when the owner is about to invite an athlete.
- Review the wording and required questions of the new athlete form with the owner.
- Test the forms on iPhone and Android, including from inside WhatsApp.
- Delete all test answers and athletes. Say that Google keeps old versions in the version history of the spreadsheets.
- Two-step verification on the Google and GitHub accounts.
- Owner's decision on a privacy notice and consent (PLAN.md, "Later").
