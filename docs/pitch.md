# Tuon PH: Demo Day pitch

**Format:** 3-minute pitch with a live demo, then judges' Q&A.
**Team:** BigBytes · **Tracks:** EdTech · Gamified Learning · AI & Automation
**Tagline:** Upload your notes. Study smarter. Level up.

> ⚠️ **Before you rehearse:** the quiz demo (step 4 below) needs the quizzes SQL to be run, the AI key to be added, and the app update to be published. Do one full run-through on the demo phone first. If quiz generation isn't working on the day, use the **backup demo path** at the end of the demo section.

---

## 1. Hook: 0:00 → 0:15

> "Midterms na bukas. You have a 40-page PDF from your prof, and the only plan is to re-read it… again. Sound familiar?"

*(If you have a real number of pages from a handout your class actually got, use it instead: [fill in: real example].)*

## 2. Problem: 0:15 → 0:35

> "Senior high and college students here in Iloilo and across the Philippines study from long PDFs and handouts. Turning those into something you can *practice* takes hours, so most of us re-read, copy notes by hand, or cram. That doesn't build recall. The AI study tools that exist are built for English-only, Western classrooms, with nothing that keeps you motivated, and nothing that lets you check where an answer came from."

## 3. Solution: 0:35 → 0:50

> "Tuon PH, *tuon* means 'study' in Hiligaynon, turns **your own file** into practice. Upload a PDF, file it under your subject, and get a quiz in seconds. Every question shows **the page it came from**, so you can trust it and check it."

The three things that matter:
1. **Your file, your subjects:** uploads are organized by the subjects you're enrolled in, with labels like Midterm or Chapter 3.
2. **Quizzes from your own material:** multiple choice, true or false, identification and fill-in-the-blank, at the difficulty you pick.
3. **Every answer is checkable:** each item has an explanation and a source page.

## 4. Live demo: 0:50 → 2:15 (85 s)

**Starting state:** already signed in to the demo account, on the **Home** tab. The Library already has one Ready file **with one quiz made earlier** (see the checklist).

| # | Screen | Tap / action | What the audience should notice | What to say |
|---|---|---|---|---|
| 1 | Home | Just show it (3 s) | Greets the student by username | "This is my study home." |
| 2 | Library tab | Tap **Library** in the bottom bar | Files grouped by **subject**, with labels and "Ready · N pages" | "My files are organized by the subjects I'm enrolled in." |
| 3 | Library → **+** | Tap **+** → **Choose file** → pick `demo-notes.pdf` → tap your subject → tap **Midterm** → **Upload** | Only PDFs can be picked; a subject is required | While it says *"Reading your PDF page by page…"*: "Tuon reads the real text of the file, page by page, with no photo scanning, so nothing gets misread." |
| 4 | Library | The new file shows **Ready · N pages** → tap **Create quiz** | | |
| 5 | Create quiz | Tap **Identification** (so 3 types are selected) → tap **5 items** → keep **Medium** → **Generate quiz** | Choose types, number of items, difficulty | While *"Making your quiz…"* shows: "Only this file's text goes to the AI. Before anything is saved, the server checks every question: the right types, four real choices, and a source page that actually exists in the file. If something's off, it tries again. A broken quiz never gets saved." |
| 6 | Quiz | Scroll slowly through 2–3 questions | **"Page N"** on every question | "Every question tells you which page it came from." |
| 7 | Quiz | Tap **Show answers** | Correct choice highlighted + explanation | "And every answer comes with an explanation from your own notes." |
| 8 | Quiz | *(Optional, only if ahead of time)* point to **Regenerate** | | "Don't like the set? Make a new one." |

**If step 5 takes more than ~15 s or shows an error:** say *"Here's one I made earlier,"* tap **‹ back** twice to the Library, and open the quiz under the first file. Continue from step 6.

**Backup demo path (if quiz generation isn't live by Demo Day):** do steps 1–4, then show the upload rejecting a scanned/photo PDF ("Couldn't read text") and explain the page-by-page extraction. Describe quiz generation as the next step. Don't show it as working.

## 5. How it works: 2:15 → 2:30

> "One Expo app runs on Android, iPhone and the web. Supabase handles login, private file storage and the database. Every table is locked so students only ever see their own files. A server function reads the PDF page by page, and another one asks Claude, an AI model by Anthropic, to write the quiz in a strict format that we check before saving."

## 6. Impact and next steps: 2:30 → 2:50

> "Students turn hours of re-reading into minutes of active practice, from their own materials. Next, we're building: taking the quiz with a score and *retry missed items*, XP, streaks and badges, flashcards and summarized reviewers, explanations in **Taglish and Hiligaynon**, and **Ask Tuon**, a chat that answers only from your file, with page references."

## 7. Close: 2:50 → 3:00

> "We're BigBytes, and this is Tuon PH. Upload your notes. Study smarter. Level up. *Tuon ta!*"

---

## Demo checklist

### The day before
1. **Make a clean test PDF:** 3–5 pages, **text-based** (exported from Word or Google Docs, not scanned), on one clear topic your audience understands (e.g. a Biology handout on cells). Name it `demo-notes.pdf`. Put it on the demo phone (Downloads folder) **and** on the laptop.
2. **Make a second, different PDF** (another 3–5 pages), so the Library looks real.
3. **Seed the demo account:**
   1. Open the app → **Sign up** with a fresh email and the username you want on screen (e.g. `bigbytes_demo`). Confirm the email if asked.
   2. **Library → Add your first PDF** → upload the *second* PDF under a subject (e.g. **Biology**) with the label **Prelim**. Wait for **Ready**.
   3. Tap **Create quiz** → multiple choice + true or false, **5 items**, Medium → **Generate quiz**. Check that every question's page is correct. This is your **backup quiz**.
   4. Open the quiz once more from the Library to make sure it loads without waiting.
4. **Do two full rehearsals** with a timer, on the demo phone, on the same Wi-Fi/data you'll use on stage.
5. **Record the full demo** as a screen video (Android: Quick Settings → **Screen record**). Keep it on the laptop desktop as the last-resort fallback.

### Before going on stage
- Demo phone: **Tuon PH 1.0.3** installed (the APK), signed in, on the Home tab. Fully charged.
- Phone mirrored to the projector (cable or screen-cast tested at the venue). [fill in: how you'll mirror, e.g. USB-C to HDMI or scrcpy]
- Laptop as backup: **https://tuon-ph.expo.app** open and signed in to the same demo account, plus the recorded video.
- Turn **off**: notifications / turn on Do Not Disturb, battery saver / low-power mode, auto-lock (set screen timeout to 10 minutes), auto-rotate.
- Close other apps. Check the internet works **in the app** (pull down on the Library to refresh).
- Font size and display size on the phone at normal, so the screen reads well on the projector.

### If something goes wrong
| Problem | What to do / say |
|---|---|
| Quiz is slow or errors | "Here's one I made earlier." Open the backup quiz. |
| Upload is slow | Keep talking about page-by-page reading; if it's still going after 20 s, skip to the existing Ready file. |
| No internet on the phone | Switch to the laptop web link. |
| Nothing works | Play the recorded video and narrate over it. |

---

## Judges' Q&A

**1. How do you stop the AI from making things up?**
Only the text extracted from the student's own file is sent to the AI, with page numbers. The AI must answer in a fixed format. Our server checks every question before saving it: the question types, exactly four distinct choices with one correct, an explanation, and a source page that exists in the file. If the check fails, it retries once; if it fails again, nothing is saved. Each question shows its page so the student can verify it. *Honest limit:* we check that the cited page exists, not yet that the fact is on that page. Our spot check: [fill in: result of checking 10 items against their pages].

**2. Who can see my uploaded files?**
Only you. Files are stored in a private folder per account, and every database table has row-level security so each student can only read their own rows. The AI key lives only on our server, never in the app. To make a quiz, the file's text is sent to the AI provider (Anthropic) for that request.

**3. How much does it cost per student?**
We use Claude Haiku 5.5, Anthropic's small, fast model, priced at $0.10 per million input tokens and $0.50 per million output tokens. Our estimate is well under one peso per quiz, even for a long file. Measured cost: [fill in: cost from the Anthropic Console after testing].

**4. Why mobile?**
Students study on their phones, on the jeep, between classes. The same code also runs on the web at tuon-ph.expo.app, so a laptop works too.

**5. What about Taglish and Hiligaynon?**
It's one of our differentiators and it's next on our roadmap. Quizzes are in English today. Hiligaynon is best-effort, so we're testing it early before promising it.

**6. Why no photos of notes?**
Reading a photo needs image recognition, which can misread words, numbers and formulas, and a misread becomes a wrong quiz answer. PDFs already contain the exact text and keep page numbers, so every question can be cited. If someone uploads a scanned PDF, we detect it and ask for a text-based file.

**7. What did you build during the hackathon, and what's planned?**
Built and working: sign up and login, the intro screens, the app's navigation, uploading PDFs organized by subject and label, and page-by-page text extraction. Quiz generation with source pages [fill in: "is working" once tested]. Planned: taking quizzes with scores, XP, streaks and badges, flashcards, reviewers, DOCX upload, Taglish/Hiligaynon, Ask Tuon chat, and progress tracking.

**8. What are the limits right now?**
PDF only (DOCX is planned), up to 10 MB and 60 pages, text-based files only, and quizzes of 5, 10 or 15 items.
