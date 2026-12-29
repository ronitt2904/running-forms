---
name: update-form
description: Changes an existing running coach form from a conversation in Hebrew - adding, removing, rewording or reordering questions, changing what is required, options, titles or texts. Use for requests such as "תוסיף שאלה על שינה", "תמחק את השאלה על כתובת", "תשנה את הניסוח", "תהפוך את השאלה לחובה", "תעביר את היעד להתחלה", "תעדכן את השאלון".
---
# Update a form

Follow CLAUDE.md. Speak simple Hebrew and never show IDs, file names or code.

1. Run `git pull --ff-only`. Find the form in `forms/index.json`. If more than one could fit, ask which.
2. Look whether the form already asks this. "תוסיף שאלה על שינה" when a sleep question exists means asking whether to change it or add another.
3. If `forms/drafts/<id>.json` exists, there are unfinished changes. Tell the owner what they are and ask whether to keep them. Otherwise copy `forms/<id>.json` there.
4. Edit only the draft, and only what was asked. One exception: a form with no `theme` yet gets `"theme": "ronit-tal"` with its next change. Tell the owner that the logo and look were added. Field shapes are described in the create-form skill.
   - Same meaning, better wording: keep the ID.
   - Different meaning, or a different kind of answer (text to choice, for example): remove the old question and add one with a new ID never used in `forms/versions/`.
   - Removing: take it out of `steps` and of `coachView`. The name and phone questions cannot be removed.
   - Unsure whether the meaning changed? Ask: "אם מישהו ענה על הניסוח הישן, התשובה שלו עדיין מתאימה לניסוח החדש?"
5. Run `node tools/forms.mjs check <id>`. Compare every reported change with what was asked, and undo anything extra.
6. Run `node tools/forms.mjs preview <id>`, check the changed page yourself if a browser is available, and send `preview/<id>.html` with SendUserFile.
   A new question also follows "The standard format" in CLAUDE.md: example text, wording, width, and a place on the page whose topic fits.
7. Say in Hebrew exactly what changed and on which page. Say that answers already received stay as they were, and that this is still only a preview. Ask for changes or a yes.
8. To stop and continue later, commit and push only the draft. After a yes, use publish-form.
