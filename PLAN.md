# Running Coach Forms: Implementation Plan

Agreed on 26 December 2026. Attach this file, together with the original HTML questionnaire, to the chat that will build it.

## 1. About the owner and how to work with her or him

- The owner is training to be a running coach and is **not a programmer**. Explain in plain language and avoid jargon.
- When the owner must do something by hand (Google permissions, GitHub settings), give numbered click-by-click steps, one stage at a time, and wait for confirmation.
- Work phase by phase (section 11). Show a working result at the end of each phase and get approval before the next.
- **Day-to-day language is Hebrew.** The person who uses the studio and creates forms talks to Claude in Hebrew, and Claude answers in simple Hebrew: questions, previews, summaries, errors and instructions.
- During the build, answer in the language the person writes in.
- Everything on screen is in Hebrew, right to left: forms, studio, notification emails and the user guide.
- Code, file names, field IDs and the skills' internal instructions stay in English. Do not make the user deal with them: say "השאלה על שינה", not `f_sleep`.

## 2. Goal

1. Create and update several types of forms by talking to Claude.
2. Share a form by link (WhatsApp, SMS, anything).
3. Save every submission automatically in one place.
4. View each person's answers comfortably in a private studio.
5. Later: build training plans from the answers, save them and share them.

Use only free, basic tools: GitHub, Google Drive, Sheets and Apps Script, and Claude.

## 3. Decisions already made

| Topic | Decision |
|---|---|
| Form hosting | GitHub Pages, from a public repo |
| Answer storage | Google Sheets in one Drive folder, one spreadsheet per form type |
| Studio | Apps Script web app in the owner's Google account. Opens only for the Google accounts on a private list (owner's decision, 29 December 2026) |
| Form builder | Claude, using skills stored in the repo. No visual editor |
| First form | One form with 7 pages, based on the original HTML. It is for learning; more forms of any size will be added as needed |
| Repo name | `running-forms` (suggested, confirm in Phase 0) |
| Notification | Email on each submission with the athlete's name and form name only |
| Language | Hebrew only for now: forms, studio, and working with Claude |
| Claude reading answers | Allowed |
| Privacy notice and consent | Not in the initial build. See "Later" in section 11 |
| Devices | Forms and studio must work on phone, tablet, laptop and desktop |

## 4. Architecture

| Part | Where | Access |
|---|---|---|
| Form definitions, form engine, skills | GitHub repo | Public. **Never any answers, spreadsheet IDs or personal details** |
| Published forms | GitHub Pages | Anyone with the link |
| Receiver (saves submissions) | Apps Script project 1 | Runs as owner, anyone can submit. Never returns stored data |
| Answers and athlete list | Google Sheets | Owner, and people she allows into the studio |
| Studio | Apps Script project 2 | Runs as the person who opens it. Needs both the private list and access to the spreadsheets |

The receiver and studio must be **two separate Apps Script projects**, so the public address can never serve studio pages.

Flow: athlete opens link -> fills form -> receiver validates and adds a row -> owner gets an email -> owner opens the studio.

### Suggested repo structure

```
CLAUDE.md                     project rules for Claude
PLAN.md                       this file
forms/index.json              list of forms: id, title, status, version
forms/<form-id>.json          one definition per form
f/<form-id>/index.html        thin page per form (short link, WhatsApp preview)
engine/                       shared code and styles that display any form
apps-script/receiver/         source copy of project 1
apps-script/studio/           source copy of project 2
.claude/skills/               create-form, update-form, publish-form
```

## 5. Form definitions

A form is data. One shared engine displays all forms, so a design fix reaches every form.

Each definition holds: `id`, `version`, `title`, `description`, `status` (draft, published or archived), `steps` with their `fields`, and `coachView`.

Each field holds: `id`, `label`, `type`, `required`, and optional `placeholder`, `options`, `width` and `showIf`.

Field types for the first version: short text, long text, date, phone, email, number, single choice, multiple choice, and yes/no with details.

Rules that protect old answers:
- A field ID is permanent. Never rename or reuse one, even if the wording changes.
- If a question's **meaning** changes, create a new ID.
- Removing a question hides it from the form. Its spreadsheet column stays.
- Every published change raises the version number.

Draft definitions in a public repo can be seen by anyone who looks there, so they must contain nothing private.

## 6. Storage

One Drive folder, for example "Running Coach", containing:

**Athletes spreadsheet:** athlete ID, name, phone, email, created date, status.

**One spreadsheet per form type:**
- `Responses` tab: submission ID, submitted time, athlete ID, form version, one column per field, and the full submission as JSON.
- Two header rows: field ID (used by the code) and Hebrew label (for people).
- `Versions` tab: a copy of the definition for every version that received answers. This lets old submissions display exactly as they were filled in.

### Linking forms to the same athlete

- A submission creates an athlete record with a permanent athlete ID.
- If the phone number already exists, the studio suggests a match and the owner confirms. The public form never reveals whether a person is already known.
- Personal links that tie a form to a known athlete come later, when there is a second form type.

## 7. Receiver requirements

- Accept only known, published forms and known field IDs. Validate required fields and size limits on the server too.
- Write columns by field ID, never by position. Add missing columns automatically.
- Use a lock so simultaneous submissions do not collide.
- Use the submission ID to ignore duplicates from double taps or retries.
- Store text as plain text, so phone numbers keep their leading zero and text starting with `=`, `+`, `-` or `@` never runs as a formula.
- Basic spam protection: a hidden trap field and a rate limit.
- Email the owner the athlete's name and form name only.
- Keep spreadsheet and folder IDs in Script Properties, not in the repo.

Test first, before building on it: a submission from GitHub Pages to Apps Script whose reply the page can read. Send the body as `text/plain` to avoid a cross-origin preflight request, which Apps Script does not handle.

## 8. Form experience

- Keep the feel of the original: steps, progress bar, clear validation messages, Hebrew right to left, Heebo font.
- Save a draft on the athlete's device. Clear it after a successful submission.
- Show "sent successfully" **only** after the receiver confirms the save. On failure, keep the answers, offer to retry, and offer to copy the answers as text.
- After success, let the athlete save or print a copy.

### Device requirements (forms and studio)

- Works from 360 px wide phones through tablets to large desktop screens, in portrait and landscape, with no sideways scrolling.
- One column on phones, two where there is room.
- Input text at least 16 px (prevents iPhone zooming) and touch targets at least 44 px.
- Right keyboard for each field: phone, email, number.
- Keyboard navigation, visible focus, labels on every field and good contrast.
- Test in iPhone Safari, Android Chrome, the browser that opens inside WhatsApp, a tablet, and desktop Chrome, Safari and Edge.

### Fix from the original HTML

- Remove the hardcoded phone number and email. Do not commit the original HTML file to the public repo.
- Remove the manual form date. The submission time is recorded automatically.
- Replace the Tailwind CDN script, which is meant for development, with normal CSS.

## 9. Studio

The whole interface is in Hebrew, right to left, including buttons, dates, messages and errors.

- **Forms:** all forms with status, version and number of responses. Buttons to open and to copy the link.
- **Responses:** list per form type, newest first, with search by name.
- **Single response, two views:**
  - *As filled:* the same steps and order the athlete saw, using the saved version.
  - *Coach view:* injuries and limitations, medications, goal and date, and availability at the top, then the rest. Controlled by `coachView` in the definition.
- **Athlete page:** all forms by one person, and later their training plans.
- **Delete:** remove a response or an athlete and all their data, with confirmation.
- Treat every answer as text when displaying it, so nothing typed in a form can run as code in the studio.

## 10. Data protection

The privacy notice, consent checkbox and parental consent are **not part of the initial build** (owner's decision). Do not add them to the forms for now. These basics stay, because the answers include health information:

- Turn on two-step verification for the Google and GitHub accounts. Never share the Drive folder by link.
- Use invented data for all testing.
- Claude reads answers only when the owner asks, through the owner's Google Drive connection. Answers are never copied into the repo.

## 11. Build phases

### Phase 0: Setup
Create the GitHub repo and enable Pages. Create the Drive folder.
**Done when:** a test page opens on the owner's phone.

### Phase 1: One form, end to end
Prove the GitHub-to-Google connection, then build the engine, the receiver and the first form, based on the attached HTML file (section 12).
**Done when:** a test submission from a phone and from a laptop each add one correct row, the email arrives, and a simulated failure loses nothing.

### Phase 2: Studio
Forms list, copy link, both views, athlete page, delete.
**Done when:** the owner can do all of this from a phone, and a different Google account is refused.

### Phase 3: Claude skills
`create-form`, `update-form` and `publish-form`. Each asks the owner the right questions, checks the definition, shows a preview, and publishes only after approval. CLAUDE.md records the rules in this plan, including that Claude always works with the user in Hebrew. Skill descriptions include typical Hebrew requests, such as "תיצור טופס חדש", "תוסיף שאלה על שינה" and "תפרסם את הטופס", so the right skill starts from a Hebrew request.
**Done when:** the user creates a small practice form and changes a question entirely in Hebrew, without seeing code or English terms, and old responses still display correctly.

### Phase 4: Launch check
Device tests, test data deleted, a short user guide written in Hebrew.
**Done when:** the first real athlete can be invited.

### Later, not in this build

**Privacy notice and consent.** To be designed with the owner: a short Hebrew notice, a consent checkbox, a process for athletes under 18, how long to keep data, and a mention that AI tools (Claude) may process answers. Israeli law treats health information as sensitive, so the wording should be checked by a professional. At the Phase 4 launch check, remind the owner once that this is still open; the owner decides when to do it.

**More form types.** Created with the skills when the owner needs them, at any size. With the second type, add personal links, so an athlete's forms connect automatically.

**Training plans** per athlete: Claude drafts from the answers, the owner edits and approves, the plan is saved in Drive and shared. Sharing needs its own privacy decision, because plans must not be public pages.

## 12. The first form

**Source:** the form is based on the attached HTML file, "שאלון ספורטאי חדש והצבת יעד". It is the reference for the questions, their full Hebrew wording, placeholders, page order and general look. If the HTML file is not attached, ask for it before building the form.

It is a starting point, not a design to copy exactly. Where it differs from this plan (automatic saving, required questions, the fixes in section 8), the plan wins.

Form ID: `intake`. It has 40 questions on 7 pages. IDs come from the HTML file. Use clearer IDs if preferred, but fix them before the first real submission.

| Page | IDs |
|---|---|
| 1. פרטים אישיים | f_name, f_birth, f_phones, f_email, f_address |
| 2. מידע רפואי ומדדים | f_height, f_weight, f_fat, f_bp, f_ergo, f_blood, f_limits, f_past_inj, f_meds |
| 3. אורח חיים, זמינות ותזונה | f_job, f_sleep, f_hobbies, f_vacations, f_avail, f_pref_days, f_access, f_gps, f_nutrition |
| 4. רקע בספורט וניסיון תחרותי | f_years, f_other_act, f_childhood, f_main_branch, f_hr_zones, f_last_year, f_last_2w, f_comps_past, f_mental |
| 5. מנופי תמיכה, חסמים ואתגרים | f_sup_self, f_sup_other, f_obs_self, f_obs_other |
| 6. יעד אישי | f_main_goal, f_goal_date, f_comps_future |
| 7. הערות נוספות וסיכום | f_extra |

**Required:** f_name, f_birth, f_phones, f_email, f_main_goal, and f_limits ("אין" is a valid answer). Everything else is optional.

`f_date` from the original is dropped, because the submission time is recorded automatically.

## 13. Known limits

- GitHub's terms do not allow Pages to be used as free hosting for an online business. Take no payments there. The forms are plain files and can move to another host.
- Updating an Apps Script app requires publishing a new version of the **existing** deployment. A new deployment gets a different address, so the forms would keep using the old code.
- Personal Google accounts have daily limits on scripts and emails. Check the current numbers in Phase 1. They should not matter at a coach's scale.

## 14. Still open

- Confirm the repo name `running-forms`. It appears in every link, together with the GitHub username