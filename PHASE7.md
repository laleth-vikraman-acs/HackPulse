# Phase 7 · Department investigations

## Running locally

After the account, key, Python and database setup in [README](README.md), start `npm run dev:ai`. It runs Next.js using webpack at [port 3174](http://127.0.0.1:3174), the document worker and the investigation worker. For a separately running site and OCR worker, start only `npm run investigate`. Keep the same database path and encryption keys across processes. The archive excludes local data, credentials, installed dependencies and model weights.

1. Sign in through [Department Login](http://127.0.0.1:3174/department/login) with a provisioned officer account. Choose Applications, open a submitted case and start review.
2. Run AI Investigation. Select a node to see its inputs, tool, elapsed time and output. Open Agent Findings to compare evidence and follow page citations. The application overview retains the earlier manual review and correspondence controls.
3. Review any proposed request, edit the public reason and instructions, and explicitly approve sending it. A private review decision has a separate reason. Use the citizen's Requests and Responses view to reply.
4. The worker picks up the response. Compare versions under AI Investigation, inspect the new evidence and accept the response in the original review controls when appropriate. Record findings and check the overview checklist. View or edit the internal draft under Recommendations. Completing internal review has no effect on title or public report status.

## Implementation and tools

A single leased worker advances a persistent plan. TypeScript functions implement the following tools. The graph renders stored tasks and dependency edges using HTML and SVG. Short runs can finish between polls. Execution history records completed steps and officer events. The copilot maps English and Tamil prompts to ten read-only tools. The server checks the current session, department role, case access and version on each invocation. Questions stay in the browser. Only the tool name, case and version identifiers, language and narrow filters are requested. Neither the copilot nor the optional model can send a citizen request, approve a decision or publish a report.

The copilot supports get_case_summary, get_submitted_documents, get_extracted_evidence, get_investigation_findings, get_transaction_timeline, get_missing_evidence, compare_investigation_versions, get_pending_review_decisions, prepare_clarification_draft and prepare_report_draft. Answers display up to 40 source cards. The draft tool displays the selected version's generated draft. Saved officer edits live in Recommendations.

The dashboard groups visible cases by grievance and status. Its seven-day chart counts submitted applications and internal officer sign-offs in Indian Standard Time. Sign-offs come from the action log even when a later investigation version opens. A completed investigation does not mean the application was approved.

| Role | Tool | Actual operation |
|---|---|---|
| Orchestrator | validate_scope | Check assignment, load the submitted snapshot, collect linked document jobs and start missing OCR work |
| Planner | select_tools | Choose checks by service, categories, responses and case clues. Revisit the plan after OCR |
| Documents | inspect_submitted_ocr | Load existing page analysis, methods, quality, accepted readings and scoped officer corrections |
| Ownership | trace_transactions | Order dated transfers and flag partial interests, missing references, cancellations and possible overlap |
| Family | classify_relationships | Separate citizen statements and document readings, flag objections and match a deceased name to a holder |
| Survey | compare_parcels | Compare survey identifiers, location and historical context, delegate eligible area comparisons to the existing conversion rules |
| Discrepancies | compare_fields | Compare recorded names and flag potential script differences. Date checks run with transfers |
| Evidence | evaluate_gaps | Check expected files, previous questions, alternative responses and review actions. Suppress duplicate proposals |
| Recommendations | prioritize_review | Map evidence concerns to suggested checks, priority and responsible party |
| Report | draft_report | Assemble a private, editable digest of claims, evidence, findings, decisions and open issues |

A finding references its source pages or an application statement. A reviewer action stores the subject identifier, officer, time, prior decision, new decision and protected notes. The run retains supporting evidence. Sign-off checks the current version, draft, decisions, acceptance of responses, pending changes, reviewed details and documents, and specialist or inspection checks when applicable. Officer corrections require a fresh run before sign-off. The earlier manual publication feature remains separate.

## Storage and controls

SQLite schema 6 adds investigations, investigation_log, investigation_changes, investigation_requests, officer_actions and investigation_worker. The reinvestigate trigger marks a case when a response arrives. The worker coalesces pending changes for a case. A unique active-run constraint and lease tokens protect against duplicate work. The versioned encrypted memory contains the plan, readings, results, draft and change summary. Audit metadata stays queryable. Previously stored cases were retained. A local pre-migration backup was made. The database reported schema 6, integrity ok and no foreign key violations.

The worker serializes execution and checkpoints between steps. Expired leases can be reclaimed. A superseded token cannot commit its step. Reuse of ownership, survey or family results requires matching input fingerprints. Document readings come from the existing processing store. Evidence checks, recommendations and the report are regenerated.

Default limits in [.env.example](.env.example) are 16 steps, two retries, 300 seconds per active run window, 15 seconds per tool and one proposed request per category. Resume and retry renew the deadline. Synchronous work is checked on return, so the tool budget cannot preempt blocked native code. External fetches use an abort signal. Manual correspondence remains available separately.

Local rules and existing OCR work without a model key. Optional hybrid assistance requires INV_MODEL=enabled, OPENAI_API_KEY, the citizen's separate department AI permission under privacy settings and officer opt-in for the run. OPENAI_MODEL selects the model. The separate investigationAI preference defaults to false on older profiles. Changing document question permission leaves it unchanged. No schema change beyond version 6 is needed.

There are at most two model requests per opted-in run. The planner receives the service, document category codes and counts. A second optional request receives up to 40 coded issues with severity, counts and available review options. The model may prioritize up to four issues. The server validates indices, allowed emphasis, source presence and uniqueness, then builds a bilingual introduction from the actual findings. Invalid suggestions leave the local draft intact. It never accepts generated facts or sends names, field values, file names, page images or quotes in these calls. Automatic reinvestigations default to local processing. No live provider inference was tested.

## Files

- [Constrained draft assistance](src/lib/investigation/brief.ts), [copilot tools](src/lib/investigation/copilot.ts), [privacy settings](src/components/citizen/Workspace.tsx) and [source viewer](src/components/Studio.tsx) with src/app/intelligence/page.tsx

- [Catalog](src/lib/investigation/catalog.ts), [rules](src/lib/investigation/rules.ts), [engine](src/lib/investigation/engine.ts), [officer operations](src/lib/investigation/office.ts) and [API](src/app/api/investigations/route.ts)
- [Dashboard and queue](src/components/department/Department.tsx), [case workspace](src/components/department/Case.tsx), [styles](src/app/department.css), src/app/layout.tsx and the department dashboard and applications routes
- [Migration](src/lib/db.ts), [shared correspondence](src/lib/hub.ts), [worker](scripts/investigate.mjs), scripts/start-ai.mjs, package.json, .env.example and README.md
- [Rule fixtures](tests/agents.mjs), [browser and integration suite](tests/department.mjs), tests/runner.mjs and screenshots/office-*.png

## Verification and observed performance

The fictional inheritance case describes a father who died twelve years ago. Three linked PDFs included a death certificate, a deed and a Patta. The first version found the deceased name on the land record, a 25-cent difference between comparable 2.50 and 2.75 acre records, and no legal heir certificate. No question reached the citizen until an officer approved it. The citizen linked a fourth PDF. The response trigger queued version 2, which removed the missing certificate issue, retained the other two concerns, and reused the ownership and survey results. The earlier version and officer decision remained available. Both versions stopped for a human.

One measured local integration run took 210 ms to drain the remaining first-version tasks after initialization, planning and a simulated lease loss. The complete second version took 156 ms. Each version recorded ten tasks. Timings include the final case API read and exclude OCR, user interaction, queue polling and screenshot capture. They are single observations on synthetic data, unsuitable as production throughput estimates.

| Check | Observed result |
|---|---|
| TypeScript, ESLint, Next production build | Passed |
| Node unit suite | 29 passed, including seven investigation rule tests |
| Python document engine | 13 passed |
| npm test and existing property demo | Login, session, OTP, role isolation, fictional matches and discrepancy checks passed |
| test:requests | All eight workflows, attachments, receipts, queue and recovery passed |
| test:ai | OCR, viewer, cancellation, correction, recovery and access checks passed |
| test:citizen | Citizen workflows and correspondence passed |
| test:department | Isolated browser, SQLite and worker cycle passed. Includes filtering, duplicate starts, scope checks, expired lease recovery, pause, resume, approval, evidence response, versioning, private notes, draft isolation, sign-off, budget failure, retry and cancellation |

Rule fixtures also covered differing subdivisions 125/2 and 125/3, partial interest exclusion, Muthu versus Muthusamy, a missing survey reading, aligned records with zero invented conflicts, invalid tools and missing references. The unreadable field was simulated in the rule fixture. The OCR suite ran separately. A hard process kill was simulated by expiring a real lease. The timeout test expired the wall deadline, without hanging a native tool.

Additional integration checks used a local provider stub and a temporary database. A document-only preference could not enable departmental processing. A valid response selected a review priority. Unknown tools and invalid references preserved the local draft. Revocation before planning blocked both calls. The suite exercised all ten copilot tools, including refusal for a citizen, a nonexistent case and an unsupported action. These checks validate the application contract only. The final browser test also opened the area citation and verified its original quote. It counted one submission and one sign-off in the seven-day chart. A 320-pixel overflow found during testing was corrected by allowing the progress columns to shrink. All twelve widths passed on rerun.

**Defects resolved.** The first task inherited a document dependency and failed before pause. The initial dependencies are now explicit. A decision enum needed a schema validator, and run details needed reviewer identity. Duplicate holder warnings now preserve corroborating citations in one finding. The draft now has a larger reading area and labeled property fields. Department AI now has a distinct permission. New citations carry a page, analysis job identifier and reading index. The viewer resolves the original quote only when the job still matches and checks OCR geometry before highlighting. Older citations can open their page without a region. The earlier development server failure was addressed by selecting webpack for local development.

## Screenshot review

Playwright checked horizontal overflow at 320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1366, 1440 and 1920 pixels. Images use fictional accounts. The isolated suite runs actual worker steps directly to control checkpoints, so its worker heartbeat badge can say offline. The separate local worker heartbeat was verified independently.

| View | Desktop | Mobile |
|---|---|---|
| Overview | [1440](screenshots/office-overview.png) | [390](screenshots/office-overview-mobile.png) |
| Applications | [1440](screenshots/office-applications.png) | [390](screenshots/office-applications-mobile.png) |
| Workspace | [1440](screenshots/office-workspace.png) | [390](screenshots/office-workspace-mobile.png) |
| Graph | [1440](screenshots/office-graph.png) | [390](screenshots/office-graph-mobile.png) |
| Execution | [1440](screenshots/office-execution.png) | [390](screenshots/office-execution-mobile.png) |
| Documents | [1440](screenshots/office-documents.png) | [390](screenshots/office-documents-mobile.png) |
| Timeline | [1440](screenshots/office-timeline.png) | [390](screenshots/office-timeline-mobile.png) |
| Family | [1440](screenshots/office-family.png) | [390](screenshots/office-family-mobile.png) |
| Survey | [1440](screenshots/office-survey.png) | [390](screenshots/office-survey-mobile.png) |
| Comparison | [1440](screenshots/office-comparison.png) | [390](screenshots/office-comparison-mobile.png) |
| Request | [1440](screenshots/office-request.png) | [390](screenshots/office-request-mobile.png) |
| Response | [1440](screenshots/office-response.png) | [390](screenshots/office-response-mobile.png) |
| Reinvestigation | [1440](screenshots/office-reinvestigation.png) | [390](screenshots/office-reinvestigation-mobile.png) |
| Decisions | [1440](screenshots/office-decisions.png) | [390](screenshots/office-decisions-mobile.png) |
| Draft | [1440](screenshots/office-draft.png) | [390](screenshots/office-draft-mobile.png) |
| Copilot | [1440](screenshots/office-copilot.png) | [390](screenshots/office-copilot-mobile.png) |
| Tamil | [1440](screenshots/office-tamil.png) | [390](screenshots/office-tamil-mobile.png) |

## Scope and readiness

Ready for a supervised local demonstration and Phase 8 planning. Phase 8 has not started. No official filing, inspection dispatch, ownership adjudication, government lookup or automatic publication was performed.

- The graph is a custom responsive dependency view. It lacks a dedicated graph library's canvas controls. The copilot is a local case-query interface with limited intent coverage and session-only conversation history.
- Name matching, family extraction, transaction grouping and boundary review depend on available structured readings. They cannot reconstruct every historical transfer or establish legal heirship. Site measurements and official interpretation need specialist review.
- Bilingual navigation, labels and many messages are provided. Technical identifiers, some task summaries, draft text and original evidence may remain in their source language. A full Tamil language and accessibility audit remains outstanding.
- The department summary uses the existing scoped listing and case queries. Large-dataset analytics, multi-worker scaling, every filter combination, live provider timeouts, live external model processing and real deployment have not been validated. Full model-assisted interpretation and narrative drafting remain unimplemented.
- Before production use, evaluate representative redacted records with authorized reviewers, test concurrent assignments and recovery under load, audit retention and key management, and separately verify external data permissions and publication controls.
