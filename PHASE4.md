# Phase 4 · Applications and department review

## Walkthrough

Use the Node 26 setup in [README](README.md) and the exact hostname http://127.0.0.1:3174. Register with fictional details and a development mobile from the allowlist. Choose a service, select a saved property or finish the property wizard, then select **Start request**. Document Assistant and Resolution Checklist also offer a link to start without a property. The [separate demo](PHASE3.md) uses its own database and accounts.

1. Fill the starred fields. Edit answers to see checklist changes. Wait for **All changes saved** or save explicitly before leaving. Continue a draft from the dashboard, the service introduction or [My applications](http://127.0.0.1:3174/citizen/applications).
2. Attach records from the private library or upload new ones. Try a renamed copy to see the duplicate prompt. For missing items, select a reason and add a note if needed. A preliminary request may omit records. Document Assistant needs an attached land document the citizen confirms is at least partly readable.
3. Check the review page and confirm the declaration to share the selected records. Save Unified Land Dashboard collections privately unless you intentionally want to request review. Drafts and private collections never enter the queue automatically.
4. Submit, then download the acknowledgement in the current interface language. The receipt is a platform record. No request goes to an external government system.
5. In a separate browser profile, use [Department login](http://127.0.0.1:3174/department/login) with an operator created as described in README. Open the [queue](http://127.0.0.1:3174/department/applications) and choose **Start review**. Reload citizen tracking to see the change. All active officers can inspect unassigned submissions. After assignment only the assigned login can view the case as an officer.

## Service coverage

| Service and desktop screenshot | Key behavior | Mobile |
|---|---|---|
| [Document Assistant](screenshots/question-document-assistant.png) | Document type, goals, condition and language. No generated explanations. | [View](screenshots/question-document-assistant-mobile.png) |
| [Inheritance & Name Update](screenshots/question-inheritance-name-update.png) | Recorded person, family rows, certificate gaps, will and prior requests. | [View](screenshots/question-inheritance-name-update-mobile.png) |
| [Name Mismatch Check](screenshots/question-name-mismatch-check.png) | Grapheme comparison with a warning about identity. | [View](screenshots/question-name-mismatch-check-mobile.png) |
| [Boundary Verification](screenshots/question-boundary-verification.png) | Recorded and estimated extents, difference and percentage using the existing conversion engine. | [View](screenshots/question-boundary-verification-mobile.png) |
| [Partition Planner](screenshots/question-partition-planner.png) | Hypothetical participant totals and excess warning. | [View](screenshots/question-partition-planner-mobile.png) |
| [Family Collaboration](screenshots/question-family-collaboration.png) | Participation and communication preferences without invitations or binding consent. | [View](screenshots/question-family-collaboration-mobile.png) |
| [Unified Land Dashboard](screenshots/question-unified-land-dashboard.png) | Private collections, labels, metadata, search and explicit sharing. | [View](screenshots/question-unified-land-dashboard-mobile.png) |
| [Resolution Checklist](screenshots/question-resolution-checklist.png) | Optional property, problem history, available records and preparation guidance. | [View](screenshots/question-resolution-checklist-mobile.png) |

## Data and access

Run `npm run db:init` after a verified backup. The incremental SQLite v3 migration extends property_documents with quality, filename and encryption state. Applications store the owner, selected property, workflow, version, form JSON, step, timestamps and immutable submission snapshot. Evidence holds immutable versions and previous-file references. application_documents links one original to multiple categories. application_events, notifications and review_queue record actions, citizen updates, sequence and reviewer assignment. Existing accounts, authentication, sessions and property records remain in place.

Submission runs under BEGIN IMMEDIATE. The server checks consent, fields, property access and version, file ownership, byte limits and integrity before committing. An application UUID is the idempotency key. The reference uses ENT, the UTC year and a unique monotonically increasing queue sequence. The submitted snapshot excludes unrelated library records. The current workflow advances through DRAFT, SUBMITTED and UNDER_REVIEW. Other status labels are reserved for later work.

Draft edits autosave after 550 ms. Pending form data can remain temporarily in sessionStorage in the current tab until saved. No document bytes go into browser storage. A stale revision is rejected. Reopen the saved version and reconcile conflicting edits manually. If authentication expires, sign in again in another tab on the same origin and retry. Interrupted uploads require retry or reselection.

## Private documents

- SQLite stores encrypted originals. AES-256-GCM uses random 12-byte nonces and binds the owner and SHA-256 fingerprint. Retrieval checks the authentication tag and hash. The original remains unchanged after decryption. Metadata, extracted text, application answers and local pending edits are outside this encryption boundary. Protect the host, database, backups and browser profile.
- In development the initial upload creates a random key under the server user's home directory at **.ent-private/documents.key** if DOCUMENT_KEY is unset. Back up that key separately from SQLite. Losing it makes the encrypted files unreadable. Keep the same key for the lifetime of the database. Production needs DOCUMENT_KEY supplied by a secret manager as the Base64 encoding of 32 cryptographically random bytes. Do not put secrets in the repository. Do not change keys without a tested re-encryption migration.
- Run `npm run evidence` for a count-only report. After backup, `npm run evidence -- encrypt-legacy` wraps legacy property files transactionally and checks each round trip. Run it with the same key as the server. File removal unlinks a draft. Retention is indefinite by default. For an approved retention period, set UNLINKED_DAYS, inspect the report and use `npm run evidence -- expire-unlinked --apply` only if deletion is intended. The command targets old unlinked Phase 4 uploads without recent activity or dependent versions. It excludes linked originals, property files and submitted evidence. It does not clean backups.
- Maximum file size is 10 MiB. Configure PDF_PAGES (100), IMAGE_PIXELS (36 million), REQUEST_MB (100 MiB per application) and PRIVATE_MB (500 MiB of Phase 4 originals per citizen). Up to 80 category links per form. The application supports PDF, JPEG, PNG and WebP. Keep scripts/read-pdf.mjs available in deployment. Previews render pages on demand using PDF.js in a child process. No public file URLs are generated.
- SHA-256 duplicate checks are scoped to one citizen. PNGs up to 12 megapixels also support decoded pixel comparison. Different originals with the same PNG pixels can be retained deliberately. There is no fraud classification. Image brightness, contrast, dimensions and edge detail and embedded PDF text counts are heuristics. They establish neither readability nor authenticity. No OCR, AI, legal decision, restoration or ownership verification runs.

## Implementation map

- src/lib/requests.ts holds bilingual questions, field options, conditions, requirement reasons and shared validation keyed to the eight existing service IDs. src/lib/applications.ts manages access, persistence, submission, notifications and the queue. src/lib/db.ts contains the v3 migration.
- src/lib/files.ts, src/lib/seal.ts, scripts/read-pdf.mjs and scripts/evidence.mjs implement validation, quality, rendering, encryption and retention. src/app/api/applications and src/app/api/properties enforce authenticated access.
- src/components/requests contains the questionnaires, upload workspace, viewer, receipt renderer, review, tracking and queue. src/components/Portal.tsx, the citizen and department pages, src/app/layout.tsx, src/app/requests.css and src/config/brand.ts connect them to the existing app. Configuration and dependencies are in .env.example, package.json and package-lock.json.
- tests/runner.mjs isolates test keys and databases. tests/request-rules.mjs covers validation, conditional evidence and authenticated encryption. tests/requests.mjs drives Chrome and API integration checks. Run `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm test`, `npm run test:requests` and `npm run build`. Run the two browser suites sequentially. Both use port 3175.

## Visual verification

| Screen | Desktop | Mobile |
|---|---|---|
| Upload workspace | [View](screenshots/upload.png) | [View](screenshots/upload-mobile.png) |
| PDF preview | [View](screenshots/dialog-preview.png) | [View](screenshots/dialog-preview-mobile.png) |
| Missing document | [View](screenshots/dialog-missing.png) | [View](screenshots/dialog-missing-mobile.png) |
| Application review | [View](screenshots/review-application.png) | [View](screenshots/review-application-mobile.png) |
| Confirmation | [View](screenshots/submitted.png) | [View](screenshots/submitted-mobile.png) |
| Citizen tracking | [View](screenshots/tracking.png) | [View](screenshots/tracking-mobile.png) |
| Department queue | [View](screenshots/department-queue.png) | [View](screenshots/department-queue-mobile.png) |
| Tamil questionnaire | [View](screenshots/question-ta.png) | [View](screenshots/question-ta-mobile.png) |

[Rendered Tamil acknowledgement](screenshots/receipt-ta.png). The browser draws shaped text onto PDF pages, preserving the displayed script as an image. Receipt text is not selectable.

## Engineering notes

The first regression exposed a misplaced client directive. The first end-to-end submission exposed SQLite history objects that React could not serialize. Both were fixed. Other fixes addressed grouped radio inputs on repeatable rows, checks for stale property revisions, hidden conditional answers in submitted snapshots, duplicate prompts during batch upload, and mobile category selection. Full-page captures place sticky bars in normal flow so they do not conceal fields in the screenshot.

The next phase can use the stored original versions, quality metadata, bilingual configuration, requirement reasons and submission snapshots. Before serving real citizens, review departmental jurisdiction and permissions, key recovery, malware scanning, auditing, retention, database scaling and accessibility on physical devices. Current filtering and pagination operate on the authorized rows loaded by the page. Physical camera operation, live SMS and external government integrations were outside the automated checks.
## Verification results · 18 December 2026

TypeScript, ESLint, 19 unit tests, the earlier Playwright regression suite, the fictional scenario checks, the Phase 4 integration and Playwright suite and the Next.js production build passed locally. The suite created eight service drafts, exercised seven submissions and kept the organization case private. Boundary Verification ran through browser submission, PDF receipt, officer assignment and citizen tracking. Other service checks combined browser rendering with API assertions. The tests covered exact and renamed duplicates, matching PNG pixels, invalid inputs, PDF page navigation, uploaded and reused files, more than one citizen, excluded officer evidence, stale edits, reauthentication, submission replay and retrieval after removing the source property link. The acknowledgement was rendered and visually checked in Tamil. Responsive captures used Chrome viewport emulation.

The local database reports schema version 3 and passed SQLite integrity_check. One legacy property original was encrypted and verified against its original SHA-256 digest after reopening the database. No unencrypted property originals remained in that database. No records were purged. Keep the development key separate when backing up this workspace. The source ZIP excludes the database, server keys and private environment settings.
