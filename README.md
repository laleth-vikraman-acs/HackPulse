See [Phase 1 onboarding, configuration and tests](PHASE1.md) before starting a new property review. The fictional mobile code requires development mode and LANDTRACE_DEMO_OTP=1.

﻿See [Security and inspection review](REVIEW.md) for the current storage requirements, file receipts, migration and inspection workflow.

See [the Victus setup guide](VICTUS.md) and [engineering report](ENGINEERING.md) for the upgraded processing pipeline. The optional local DocRes service runs before the built-in image fallback.

# LANDTRACE AI

A bilingual Tamil Nadu land-record review application for K! HACKS 4.0. Use fictional data for the hackathon. This is a review aid. It cannot decide ownership, boundaries, inheritance or government action.

## Start locally

Use Node 24 or 26 with npm and Chrome installed. Tested on Windows with Node 26. On Windows the default browser executable is C:/Program Files/Google/Chrome/Application/chrome.exe. Set CHROME_PATH in the shell if different. On Linux install Playwright Chromium and system libraries with `npx playwright install --with-deps chromium`. Run from the project directory.

```sh
npm ci
npm run seed
npm run build
npm start
```

Open [the applicant portal](http://127.0.0.1:3000) and [the admin login](http://127.0.0.1:3000/admin/login) in separate browser profiles so cookies stay separate. For development use `npm run dev` instead of building and starting. On Windows use npm.cmd if PowerShell blocks npm.ps1. Local data persists in .local/demo. The seed script skips a database already containing the family account.

| Portal | Local demo email | Password |
| --- | --- | --- |
| Applicant | family@example.test | FamilyDemo42! |
| Admin | admin@example.test | ReviewDemo42! |

### Three-minute walkthrough

1. Sign in as the family. Open My submissions and select LT-2026-0042. Review the fictional Kovilpalayam records. Try the assistant with a question about the survey number.
2. Open the same case as admin. Under Agent findings compare the survey references 125/2 and 125/3. The Patta and sale deed for the same interest differ by 0.25 acres or 25 cents. The old Adangal has a different survey reference, so no numeric difference is attributed to that pair.
3. Review the family graph and the missing FMB. Choose Request more documents. Refresh the family session and upload a supporting document or indicate it is unavailable. Refresh the reviewer session. When there was a previous run, the response triggers another evidence review.
4. Record a note and confirm or dismiss each finding. Confirmation acknowledges a discrepancy for the report. Specialist review and another check leave publication blocked. Enter actual official correspondence only when relevant.
5. In Final report choose Edit report, fill Reviewer comments, review both summaries, save, check the release boxes and explicitly publish. Refresh the applicant page and download the PDF. Publication locks that version.
6. For an independent application, start from User Portal and verify a mobile number. Choose insufficient documents to submit without files. All five issue types have separate requirements and questions. Location suggestions are illustrative and allow free typing.

## Architecture

- Next.js App Router and TypeScript. The catch-all page resolves the portal routes and the API validates access independently for every request. Tailwind, custom Radix-based controls, Lucide, Inter, Noto Sans Tamil, React Hook Form and Zod. The homepage displays only the photographic portion of the supplied third reference via CSS. Replace that asset before redistribution if rights are uncertain.
- Local mode uses Node SQLite, scrypt passwords, hashed session tokens and private files outside public. A case is a revisioned aggregate. Supabase mode uses Auth, private Storage, a PostgreSQL aggregate and transactionally maintained per-case JSONB projections. Access to case tables is server-only under RLS. Profiles allow self-read. The API removes internal review data for applicants and chat history for reviewers. Hosted file links expire after 90 seconds. Local files require the current session on every request.
- PDF.js and Sharp read pages and produce enhanced previews. The original is retained. Local analysis reads labelled lines such as `Survey: 125/2` and `Area: 2.50 Acres`. For sparse image pages it runs English and Tamil Tesseract locally. OCR readings require verification. No sample findings are substituted for uploaded data.
- lib/agents.ts contains the controlled orchestrator and tools for extraction, reconciliation, relationships, evidence planning and drafting. It branches on issue, evidence, quality and prior extraction, records action events and pauses for review. Model calls have a second attempt and validated JSON outputs. The local assistant uses field lookup and citations. Live mode uses multimodal extraction, question answering and report drafting. Deterministic checks control comparisons and release gates.
- React Flow renders stakeholders. Leaflet uses OpenStreetMap tiles and Turf computes draft area and perimeter. Pan to the site, select Draw, click corners and drag to edit. No geometry is inferred from a survey number. Map tiles require network access. GPS requires browser consent. Configure both optional satellite variables before building only with a licensed tile provider.
- lib/integrations.ts defines a typed import format and connector contract. No government service endpoints are configured. Uploaded records and manually entered official correspondence are supported.

## Hosted configuration

Use a fresh Supabase project. Apply supabase/migrations/202612170001_landtrace.sql once with a privileged migration account before registration. Copy .env.example to .env.local. Set LANDTRACE_MODE=supabase, SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. Keep service credentials on the server. Register and verify an account, then promote its exact UUID using a trusted SQL console.

```sql
update public.profiles set role = 'ADMIN' where id = 'REPLACE-WITH-VERIFIED-UUID';
```

Leave the local demo users out of hosted deployments. Optionally set OPENAI_API_KEY and OPENAI_MODEL to a model accepting images and JSON mode. Applicants opt into external processing on the property form. Without consent or a key, the server uses local tools. Consented records, questions, and report context can be sent to the provider. Never use sensitive production documents for testing.

Deploy on a long-running Node host with a writable .local/ocr directory, npm dependencies, fonts and Chrome. Build with `npm ci && npm run build`. Start behind a same-origin HTTPS reverse proxy using `npm start` on the host, or `npx next start -H 0.0.0.0` inside a private container. Forward the original host and protocol. Strip untrusted client IP headers and supply the correct x-real-ip. Allow 10 MB uploads plus multipart overhead. Use a fresh session after expiry. Never expose local mode publicly. Test registration, authenticated downloads, private storage, AI consent and admin separation against staging before use.

## Verification

```sh
npm run check
npm run lint
npm run test:db
npm run build
```

In a dedicated terminal set LANDTRACE_TEST=1 in the shell (PowerShell uses `$env:LANDTRACE_TEST='1'`), run `npm run seed` and `npm start -- -p 3210`. In another terminal run `npm test`. The test suite creates fictional accounts and records. TEST_URL overrides the default loopback URL. Never run it against real data. Screenshots and a rendered report page go to .local/tests. The migration test uses PGlite with minimal simulated Auth and Storage schemas.

## Limits before production

- This is a hackathon build. Hosted Auth, Storage, satellite tiles and live model behavior need environment-specific testing. No production privacy or security audit has been performed. Add isolated document processing, malware scanning, robust retention and erasure, backups, session refresh, server-side list pagination and background jobs before handling real records.
- The five examples are synthetic PDFs. The faded record uses an unreadable placeholder. Handwriting, damaged records, complex tables and OCR accuracy are unverified. The local assistant is a rules-based fallback. Model citations, bounding boxes, translations and extracted relationships need human checking. Some system errors, evidence labels and free-text reviewer content remain in English.
- Uploads are limited to 10 MB each, 30 PDF pages and 40 stored files per application. Draft deletion removes a selected file. Replacements retain prior versions. A failed storage/database transition can leave an orphan requiring cleanup. Case updates and timeline events appear on refresh. A failed run may need manual retry. Re-running replaces the current draft and findings while retaining previous run snapshots and decision logs.
- Reviewers attest document and official-response checks manually. The report has bilingual summaries and English detail. Publication is single-release. Notifications are in-app only. Location data is a small sample. The family graph supports multiple generations and one primary link per person. Draft parcel drawing supports a single polygon and does not verify geometry against official sources.

## Automated admin investigations

An applicant submits after document processing finishes. The server saves a queued review with the application, so it appears in Applications while work continues. An open dashboard refreshes every five seconds. Open a case to see its current stage. A submitted response, an admin rerun or a change in record type or extracted value also starts a fresh investigation outside a pending request. Past decisions remain in the activity log. Review any draft edits before rerunning as the draft is regenerated.

The coordinator in lib/review.ts runs one investigation at a time. It uses revision checks when committing results. A pending run can restart when the dashboard or application is next opened. This design assumes a single long-running web process. The admin can retry an interrupted run from the case heading.

The investigation uses existing OCR and fields, checks readability, compares names, surveys, subdivisions and areas, identifies missing records and prepares a bilingual draft. The planner in lib/agents.ts routes additional checks using the selected issue, answers and available evidence. It can flag differences from the application and build a family review list. Official responses are summarized from staff entries only.

Without OPENAI_API_KEY or applicant AI consent, planning and drafting use local rules. With both, the model can add allowlisted checks and a reviewer question. It cannot suppress baseline checks, contact applicants, approve findings, submit filings or publish. A failed planning or report call is logged and falls back to local work. Live extraction still requires the provider if enabled. Review the original pages before accepting any suggestion.

In the admin overview, expand Investigation steps to inspect each action. Review proposed requests before sending them, resolve findings, record applicable authority responses and check the final draft before release. The test suite uses fictional records and local planning. No hosted model credentials are bundled.

## Team Name : HackPulse

## Team Members

1. **Laleth Vikraman A C S**
   - GitHub: [laleth-vikraman-acs](https://github.com/laleth-vikraman-acs)

2. **Visvapriyan P**
   - GitHub: [Visvapriyan23](https://github.com/Visvapriyan23)

3. **SHYLESH PRIYAN B**
   - GitHub: [shyleshpriyan222-png](https://github.com/shyleshpriyan222-png)

4. **Vigneshwaran M**
   - GitHub: [vigneshwarann901-art](https://github.com/vigneshwarann901-art)
