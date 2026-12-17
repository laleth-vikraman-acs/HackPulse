# Phase 6 · Citizen portal development report

## Running the demo on Windows

The existing site and local analysis worker use the same SQLite database and document key. If they are already running, open [the citizen dashboard](http://127.0.0.1:3174/citizen/dashboard) and use a separate browser profile for [department login](http://127.0.0.1:3174/department/login). A single browser profile shares a session across tabs.

For a new checkout, follow [portal setup](README.md) and [local AI installation](ai-service/README.md). Back up the database and document key before upgrading another installation. To return to this project after stopping existing servers, run the following in PowerShell.

```powershell
Set-Location D:\e-Nila_Thozhan\e-Nile_Thozhn
npm.cmd run db:init
npm.cmd run dev:ai
```

Use the exact hostname 127.0.0.1 on port 3174. The separate fictional property demo on localhost port 3176 uses another database. The ZIP omits credentials, databases, keys, virtual environments, dependencies and model weights. No new provider account is needed for the local portal.

## What changed

- The bilingual citizen shell provides an icon sidebar with saved collapse state, mobile navigation, quick access to accessibility controls, account navigation and grouped search. Search matches authorized metadata in the browser after a short delay. It supports arrow navigation, Escape and clearing the query.
- The dashboard uses the signed-in citizen's name and data. Active properties include unfinished, non-archived entries. Active applications count submitted cases excluding closed and report-ready cases. The vault counts current property files and private application evidence. Each unfinished property, draft and unanswered department request contributes one action. Readability issues and reported missing records are surfaced separately as observations.
- The eight existing services are available from New Request. The portal reuses property lookup, EC import, the deterministic area converter, applicant relationships, service-specific questions, upload inspection, duplicate detection and immutable submission snapshots. Property filtering and tabs use recorded locations and sources. No parcel boundaries are inferred.
- Applications support filters, sorting, draft continuation, confirmed deletion with private files retained, acknowledgements and a timestamped history. Department staff see outstanding responses in the existing queue. Only the assigned reviewer can request information, accept a response or publish a citizen-facing report.
- Vault thumbnails are loaded from authenticated routes. Files support display labels, version links, draft association, private property association, downloads and access to Phase 5 analysis. Submitted evidence and linked versions are protected against removal. Unused evidence removal deletes its analysis and can leave prior conversation excerpts. Property originals are managed through their existing property workflow.
- The local assistant uses session-scoped, read-only lookups for property and application lists, status, missing records, outstanding requests, document lists, summaries, citations, comparisons, reports, next steps and unit conversions. It stores encrypted conversation turns. Try “What is my application status?”, “Which documents are missing?”, “2.5 acres to cents” or “எனது விண்ணப்பத்தின் நிலை என்ன?”. Select relevant documents before asking about their contents. Citation links open the original document workspace. Restoration, visual comparison, OCR, corrections and optional external questions remain available there.
- Settings support name, district, optional email, language, large text, contrast, reduced motion, speech and routine notification preferences. A registered mobile number stays read-only. Users can sign out other sessions. External questions require a server key, account permission and separate confirmation. Revoking permission blocks subsequent sends. Previously shared data and submitted evidence remain.
- My Family imports reported participants from application forms and lets the citizen save separate editable records linked to properties and evidence. Relationship previews carry no legal determination. No invitations or external messages are sent.
- The inbox stores read status and has category and unread filters. A lightweight count check runs on focus and every 30 seconds in visible tabs. Acknowledgements, generated document summaries and explicitly published reports use the portal's Tamil-capable PDF renderer.

## Two-way review flow

1. Submit a fictional application with evidence. Sign into the department portal in a separate profile, open the queue and select **Start review**.
2. Choose **Request Additional Information**. Supply the type, reason and public instructions. Set priority and a deadline only when applicable. Each request receives its own identifier. A transaction updates the status, event log and notification. The action list derives from open questions.
3. In the citizen portal, go to **Action Required**. Respond with a written explanation, an existing vault file, a new upload, an unavailable-document explanation or a request for assistance. A replacement upload can select a predecessor. The upload remains private until the response is committed.
4. The response is unique per question. The database preserves the original request, timestamp, response and supplemental evidence separately from the submitted snapshot. Independent open questions keep the case in MORE_INFORMATION_REQUIRED. The final answer returns it to UNDER_REVIEW.
5. The reviewer can accept a response or ask a linked follow-up. Publication requires all questions to have a recorded disposition. Only explicitly published text is exposed as a review report. Private officer notes remain visible only to their author.

## Data, routes and source files

Schema version 5 runs under the existing write transaction in src/lib/db.ts. It copies evidence into a schema that permits an empty application origin for private vault uploads while retaining owner and hash uniqueness. It extends notifications with read state, routing and deduplication fields. New tables cover citizen_preferences, information_requests, information_responses, vault_labels, citizen_family, report_publications and citizen_chats. Triggers capture property changes, sign-ins and analysis outcomes. Indexes support document linkage, queues, inbox counts and timeline lookups. The prior snapshot guard remains in force.

The new **/api/citizen** endpoint handles authenticated reads of counts, section data, request threads, acknowledgements and private file previews. Its POST handler validates origin, session and input before profile, vault, family, notification, conversation or review operations. The existing /api/applications upload path now supports private vault intake. The intelligence route supports vault scope and checks consent and note visibility on the server. Read endpoints do not trust a browser-supplied owner ID.

| Area | Created or updated paths |
| --- | --- |
| Data and workflow | src/lib/hub.ts, db.ts, applications.ts, scripts/evidence.mjs |
| APIs | src/app/api/citizen/route.ts, src/app/api/intelligence/route.ts |
| Portal | src/components/citizen/{Frame,Layout,Overview,Workspace,Tracking}.tsx, src/app/citizen.css, src/app/layout.tsx |
| Pages | src/app/citizen/dashboard, [section] page and loading state, applications, services and properties layouts, src/app/intelligence/page.tsx |
| Existing components | Portal.tsx, Studio.tsx, land/Workspace.tsx, requests/{Request,Common}.tsx and requests/receipt.ts |
| QA and documentation | package.json, tests/{runner,citizen,demo}.mjs, screenshots/citizen-*.png, README.md and this report |

## Screenshots

Desktop captures use 1440 pixels and mobile captures use 390 pixels. The test uses fictional profiles and files. For full-page captures the fixed navigation is positioned at the page edges so it does not obscure the middle of a long screenshot. Layout checks use the normal navigation.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Personalized overview | [Desktop](screenshots/citizen-dashboard.png) | [Mobile](screenshots/citizen-dashboard-mobile.png) |
| Tamil dashboard | [Desktop](screenshots/citizen-tamil.png) | [Mobile](screenshots/citizen-tamil-mobile.png) |
| My Properties | [Desktop](screenshots/citizen-properties.png) | [Mobile](screenshots/citizen-properties-mobile.png) |
| My Applications | [Desktop](screenshots/citizen-applications.png) | [Mobile](screenshots/citizen-applications-mobile.png) |
| Document Vault | [Desktop](screenshots/citizen-documents.png) | [Mobile](screenshots/citizen-documents-mobile.png) |
| Application tracking | [Desktop](screenshots/citizen-tracking.png) | [Mobile](screenshots/citizen-tracking-mobile.png) |
| Request additional information | [Desktop](screenshots/citizen-officer.png) | [Mobile](screenshots/citizen-officer-mobile.png) |
| Citizen response | [Desktop](screenshots/citizen-response.png) | [Mobile](screenshots/citizen-response-mobile.png) |
| Nizha AI | [Desktop](screenshots/citizen-assistant.png) | [Mobile](screenshots/citizen-assistant-mobile.png) |
| Notifications | [Desktop](screenshots/citizen-notifications.png) | [Mobile](screenshots/citizen-notifications-mobile.png) |
| Profile settings | [Desktop](screenshots/citizen-settings.png) | [Mobile](screenshots/citizen-settings-mobile.png) |
| My Family | [Desktop](screenshots/citizen-family.png) | [Mobile](screenshots/citizen-family-mobile.png) |
| Reports | [Desktop](screenshots/citizen-reports.png) | [Mobile](screenshots/citizen-reports-mobile.png) |
| Action Required | [Desktop](screenshots/citizen-actions.png) | [Mobile](screenshots/citizen-actions-mobile.png) |
| Help | [Desktop](screenshots/citizen-help.png) | [Mobile](screenshots/citizen-help-mobile.png) |

## Defects found and corrected

- A preselected service hid the language switch on the registration success screen. The registration bar now stays visible.
- SQLite rows with a null prototype broke rendering at the Next.js client boundary. The frame now supplies serializable data.
- Opening the profile menu left a second logout control in a closed dialog. Closed menus now unmount their controls.
- Existing land form styles made some primary labels blue on blue. Scoped colors and a computed-color regression check protect those controls. The document assistant shortcut is kept away from the response form.
- Vault analysis used the generic application back link. It now returns to the correct vault document.
- Officer review notes previously used the same retrieval path as shared annotations. Queries now restrict private notes to their author. A separate test checks that the same note is present for the officer and absent for the citizen.
- The document viewer's clearer-copy action now enters the same request workflow. Separate requests are identifiable in the inbox.
- Route type generation was refreshed after adding the nested layouts. On a stale checkout run `node_modules\.bin\next.cmd typegen` before standalone validation.

## Verification

| Check | Result |
| --- | --- |
| TypeScript, ESLint | Passed |
| Node unit tests | 22 passed |
| Python engine tests | 13 passed |
| Portal, OTP, session, department and property regression | Passed |
| Fictional demo lookups and area discrepancy | Passed |
| Eight-service application, upload, recovery, queue and receipt suite | Passed |
| OCR, cancellation, correction, recovery, viewer and isolation suite | Passed |
| New citizen and reviewer integration suite | Passed |
| Production build | Passed, 15 static pages generated |

The Phase 6 Chrome run uses a temporary database, real development authentication, an isolated CPU OCR worker and fictional files. It exercises an empty account, personalized counts, a saved property, draft continuation, filtering, search, sidebar persistence, language switching, mobile navigation, private notes, cross-account denial, separate information requests, duplicate rejection, replacement upload through the response form, retained original snapshot, review resumption, citation links, PDF downloads, publication eligibility, read counts, profile updates, consent changes, logout and expired sessions. Some transitions use authenticated HTTP requests within the browser sessions. The automation checks for horizontal page overflow at widths of 320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1366, 1440 and 1920 pixels. Desktop and mobile screenshots were visually reviewed.

An additional migration rehearsal created a separate database with the archived Phase 5 schema, encrypted fictional bytes, linked evidence, a locked submission and an old notification. After migration the ciphertext matched byte-for-byte, decrypted correctly, links remained valid, the original submission stayed immutable and the notice was readable. The main database reported version 5, integrity ok and no foreign-key violations.

Run the following from the configured checkout. Reuse the Python and fixture setup in [the analysis guide](ai-service/README.md). Run the browser suites sequentially because they share a test port.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:unit
npm.cmd test
npm.cmd run test:requests
npm.cmd run test:ai
npm.cmd run test:citizen
npm.cmd run build
```

For the separate fictional demo, start `npm.cmd run demo` and run `node tests/demo.mjs` on first use or `node tests/demo.mjs --existing` once the fictional test account exists.

## Remaining limits and Phase 7 readiness

- Ready for a local demonstration and further development. No production load, independent accessibility audit, device keyboard matrix or real-government integration was tested. Browser widths simulate device sizes. Some technical terms and user-entered records remain in their original language.
- Local account questions use deterministic intent matching. Free-form coverage is limited. The assistant displays up to 100 recent stored turns and analyzes up to four selected documents per question. It links to the detailed viewer for visual evidence. External questions remain opt-in inside that viewer. No provider key was available to test a live transfer. Local read-aloud depends on installed voices.
- Unclear scans and reported differences require human review. The action counter covers drafts and open reviewer requests. Other observations appear as insights or inbox updates. No deadlines are inferred. The location summary uses recorded text. No parcel geometry or live map service was added.
- Account metadata is loaded server-side and filtered locally. File bytes, page OCR and enhanced copies are fetched on demand. Larger deployments should add indexed server-side search, retention review, load testing and a managed publication and audit process. Phone changes require a separate verified workflow that is not offered here.
- Reports are platform records. Publication is a direct, confirmed reviewer action with no draft editor. The family preview records reported relationships only. No advanced graph, partition simulation, family invitations or Phase 7 features were started.
