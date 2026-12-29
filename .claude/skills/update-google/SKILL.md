---
name: update-google
description: Moves a code change from GitHub to the owner's Google projects (the studio or the receiver) and checks that both hold the same code. Use after every change in apps-script/, and for requests such as "מה צריך לעדכן בגוגל?", "עדכנתי את הסקריפט", "הדבקתי", "הסטודיו לא התעדכן", "האם גוגל ו-GitHub מיושרים?".
---
# Update the Google projects

Follow CLAUDE.md. GitHub is always first: Google may only receive code that is already pushed.

| Project name in Google | What it does (say this in Hebrew) | Files: GitHub -> Google |
|---|---|---|
| Running Coach Receiver | מקבל את השאלונים ושומר אותם | `apps-script/receiver/Code.gs` -> "קוד" |
| Running Coach Studio | הסטודיו הפרטי | `apps-script/studio/Code.gs` -> "קוד", `apps-script/studio/Index.html` -> "Index" |

## Before asking the owner to do anything
1. Run the checks in CLAUDE.md, commit, push to main. Confirm that `git fetch` shows HEAD equal to origin/main. If the push failed, stop and say so. Never hand over code that is not in GitHub.
2. Get each project's direct link: search Google Drive for `mimeType = 'application/vnd.google-apps.script'` and take `viewUrl` of the project with the exact name above. Never write these links or IDs in the repo. Without the Drive tools, link to https://script.google.com/home and give the exact project name.
3. Download each of the two projects with the Drive download tool (export type `application/vnd.google-apps.script+json`, saved to a file) and run `node tools/google-code.mjs <receiver|studio> <saved file>`. It says which files differ.
   - Ask the owner to update only the files that differ.
   - If Google holds code that was never in GitHub, stop and show the owner what it is before anything replaces it.

## What to tell the owner (Hebrew, in this order)
1. A first line that names what needs updating and what does not, for example: "צריך לעדכן פרויקט אחד: **Running Coach Studio**, שני קבצים. ב-**Running Coach Receiver** אין מה לעדכן."
2. One numbered block per project, with the project name in bold in its heading. Never "הסקריפט של הסטודיו" or "הפרויקט השני" without the name. For each file: the direct link to the project, the direct GitHub link to that file (https://github.com/ronitt2904/running-forms/blob/main/<path>, copy icon with two squares above the code), and the name of the file in Google to replace. Then save (disk icon).
3. Do not paste the code into the chat. A long block can be cut or changed on the way, and the GitHub link is exactly the saved code.
4. If permissions changed or the change needs setup, say which function to run and in which project.
5. Ask the owner to write "הדבקתי" BEFORE publishing the version.

## After the owner pasted
1. Download and compare again. If it is not ALIGNED, say which file in which project is wrong and what to do. Do not continue.
2. When aligned, give the publishing steps for that project, by name: פריסה, then ניהול פריסות, the pencil (עריכה), choose a new version in the version list, blue button. Never פריסה חדשה.
3. The comparison sees the saved code, not which version is published. So ask the owner to check one visible thing that only the new version has, and say what it is.
