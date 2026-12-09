# T-001: Upload a PDF and extract its text with page numbers

- **Type:** feature
- **Scope:** MVP
- **Status:** in progress
- **Size:** L (a day or more)
- **Created:** 2026-12-09

## Why
Every Tuon PH feature (quizzes, reviewers, flashcards, Ask Tuon) needs the exact text of the student's own file, with page numbers so answers can be checked against the source. This is the "heart of Tuon PH" in the project description (Section 5, steps 1–4).

## What to build
A student opens **Library → Add learning files** (Figma "Add learning files"), picks a PDF, files it under a subject, and the app uploads it and pulls out its text page by page. The file then appears in the Library as **Processing… → Ready** (or a clear error).

1. **Choose a file:** the picker only offers PDFs. Anything else, including images, is rejected with a clear message.
2. **Check the file:** type and size are checked before upload. A scanned PDF (page images only, no readable text) is detected, and the student is asked for a text-based PDF or a DOCX instead.
3. **File it:** the student picks one of their subjects or adds a new one by typing a name (required), plus optional labels (Prelim, Midterm, Chapter 3…).
4. **Upload and extract:** the file goes to private storage, and a server function reads the text **page by page**, cleans it, and saves small sections that keep their page number.

## Acceptance criteria
- [ ] On Android and web, the file picker shows PDFs only. Choosing a non-PDF shows "Only PDF files are supported for now."
- [ ] A PDF over the size limit is rejected before uploading, with the limit stated in the message.
- [ ] The student can't continue without picking a subject or adding one; labels are optional.
- [ ] After upload, the file shows in the Library with status *Processing*, then *Ready* with its page count.
- [ ] A scanned or image-only PDF ends as *Couldn't read text*, with a message asking for a text-based PDF or DOCX.
- [ ] Each saved text section has the correct page number (checked with a 3-page test PDF whose pages say "Page 1/2/3").
- [ ] A student can only see their own files and sections. Another account gets nothing (RLS).

## Notes
- **Figma:** "Add learning files" (the dashed upload box, "Choose file", "Files stay private to your account"), "My library", and the Library tab's **+** button.
- **Database (migration):**
  - `subjects`: id, user_id, name, unique per user.
  - `files`: id, user_id, subject_id, labels text[], name, storage_path, size, page_count, status (`processing | ready | failed`), error.
  - `file_sections`: id, file_id, user_id, page, position, text.
  - All with RLS limited to `auth.uid()`.
- **Storage:** a private Supabase Storage bucket `uploads`, one folder per user (`<user_id>/…`), with storage policies limited to the owner.
- **Edge Function** `extract-file`: downloads the file and extracts text per page with a Deno-compatible PDF library (to be chosen when building), then saves sections and marks the file ready or failed. "Scanned" = little or no text per page.
- **Needs a new Android build:** the file picker (`expo-document-picker`) is a native library. Bundle the unused-starter cleanup into the same build.
- **Library tab:** this ticket replaces the "coming soon" card with the real file list (name, subject, status, page count). Fuller Library features (filter, search, labels) are a separate ticket.
- **Follow-up tickets** to create later: DOCX support (section by section), and onboarding where students set their enrolled subjects.

## Assumptions
- **PDF only** in this ticket, as requested. DOCX comes in a follow-up ticket.
- **Size limit 10 MB and 60 pages** to stay within Edge Function time and memory limits. Adjust after testing.
- Subjects can be added right inside the upload flow for now, because onboarding subjects aren't built yet.
- One file per upload.
