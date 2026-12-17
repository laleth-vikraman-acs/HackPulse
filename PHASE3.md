# Phase 3 · Property identification

## Local walkthrough

Follow [the setup guide](README.md) with Node 26. Use the normal app at http://127.0.0.1:3174 for manual entry and private uploads. For fictional examples run `npm run demo` separately and visit http://localhost:3176. Keep those hostnames distinct to separate browser cookies. The demo seeds .data/demo/fictional.sqlite, uses development OTP and refuses production mode. Never upload personal information to this environment.

1. Choose Boundary Verification, register with fictional details and 9000000001, or sign in if registered. Read the code in the local SMS inbox. No SMS is sent.
2. Open Find Property and pick a fictional scenario. The Kovilpalayam mapping in this demonstration is illustrative. The example identifiers are unrelated to real land.
3. Review the source entries and timeline. Try 128/2A to compare 2.50 acres against 2.75 acres. The difference is 25 cents. Check that both entries refer to the same parcel and share before drawing conclusions.
4. Choose a relationship, mark any disputed fields and continue to the selected service. Open My Properties to resume a saved draft, change property, archive or restore. Save before leaving a step. Confirmation records the citizen's assessment only.

| Survey | Fictional scenario |
|---|---|
| 125/2A | R. Muthu, 2.50 acres |
| 126/2A | Deceased holder |
| 127/2A | Different names |
| 128/2A | Different extents |
| 145 | Choose 1A, 1B or 2A |
| 129/2A | Missing EC |
| 130/2A | Overlapping claims |
| Unknown | Missing survey details |

## Location coverage and sources

The [Tamil Nadu district list](https://lokbhavan.tn.gov.in/districts-of-tamil-nadu/) covers 38 districts. The included [Coimbatore revenue directory](https://coimbatore.nic.in/revenue-administration/) adds 11 taluks. The village subset includes 15 entries from [Annur](https://cdn.s3waas.gov.in/s3d9fc5b73a8d78fad3d6dffe419384e70/uploads/2018/06/2018061182.pdf), [Mettupalayam](https://cdn.s3waas.gov.in/s3d9fc5b73a8d78fad3d6dffe419384e70/uploads/2018/06/2018061146.pdf) and [Madukkarai](https://cdn.s3waas.gov.in/s3d9fc5b73a8d78fad3d6dffe419384e70/uploads/2018/06/2018061180.pdf). Tamil display labels are local translations. Use manual entry outside coverage.

To extend the directory, back up SQLite and run `npm run locations:import -- file.json`. Supply a JSON array in parent-first order. Each entry needs id (lowercase ASCII letters, digits, underscores or hyphens), parent (e.g. tn-coimbatore or tn-coimbatore-annur), en, ta and source (HTTPS government or NIC URL). Optional fields include aliases (string array), revenueCode and lgd (strings). Use stable internal IDs. Verify each source and administrative relationship independently before import. URL validation alone cannot verify facts.

[TNGIS](https://tngis.tn.gov.in/api.html) describes API categories. No authorized interface was verified for parcel searches, EC retrieval or property-linked phone verification. The [land services](https://eservices.tn.gov.in/) and [registration](https://tnreginet.gov.in/portal/) portals were inaccessible during research. Provider methods return unavailable. No portal scraping or simulated fallback occurs in ordinary mode.

## Data and operations

Run `npm run db:init` after a backup. Version 2 extends the existing SQLite database in a write transaction. It keeps Phase 2 accounts and sessions. Properties belong to individual citizens. The server checks ownership on reads and writes and uses versions to reject stale updates. Record snapshots and transactions are stored as JSON. Separate tables store documents, disputes, events, service links, imported locations and the demo catalogue. The service link reserves space for a future application. No case is submitted.

PDF, JPEG and PNG originals are stored in private SQLite blobs. Uploads are limited to 10 MB each and 20 active documents per property. Removal hides the original and retains the stored bytes. Protect database files and backups. Before public deployment add retention and purge controls, encrypted storage, malware scanning, operational monitoring and an independent security review.

Keep scripts/read-pdf.mjs and its runtime dependencies available. PDFs are limited to 100 pages. Preview renders the first page. Extraction looks for supported labels followed by a colon and value on text lines or separated by semicolons. It reads up to 20,000 characters per page and caps recognized transactions at 100. Complex tables, inconsistent labels and Tamil variations may be missed. Images and scanned documents need manual review. No OCR or authenticity checks are included.

## Code and verification

- src/app/citizen and src/components/Portal.tsx connect dashboard, service selection and property routes. src/components/land, src/app/land.css, layout.tsx and src/config/brand.ts provide the bilingual workflow and privacy copy.
- src/app/api/properties and src/lib/{db,properties,property,files,read-record,providers,locations,demo,land-area}.ts implement persistence, validation, records, source handling and area conversion.
- scripts/{demo,locations,read-pdf}.mjs, package files, Next configuration, tsconfig and .gitignore support local operation and isolated tests.
- Run the verification commands in README. tests/check.mjs invokes tests/land.mjs. tests/area.mjs covers calculations and validation. With the demo running, use `node tests/demo.mjs` against fictional data only. It writes demonstration records for 9000000002. Screenshots use Chrome viewport emulation. Physical camera capture and live providers remain untested.

[Desktop record review](screenshots/records.png) · [Mobile review](screenshots/records-mobile.png) · [Desktop comparison](screenshots/demo-area.png) · [Tamil mobile comparison](screenshots/demo-area-ta-mobile.png) · [Saved properties](screenshots/my-properties.png) · [Mobile service](screenshots/service-mobile.png)
