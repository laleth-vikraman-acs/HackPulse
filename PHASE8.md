# Phase 8 · Conflict assessment and officer review

## Using the portal

Start `npm run dev:ai` after completing the [project setup](README.md). The local web app, OCR worker and investigation worker share one SQLite database. Existing cases keep their historical versions. A new run is required for an older case to receive a risk assessment.

1. Sign in with a provisioned [department account](http://127.0.0.1:3174/department/login). Open Applications, take an unassigned submission into review and run the investigation.
2. Open [Risk & Conflict Centre](http://127.0.0.1:3174/department/risk). Filter by priority, classification, coverage, factor, district, village, survey, grievance, reviewer, assessment date or review status. Open a case to see the Risk Assessment tab.
3. Choose a factor for source readings, recorded points and omitted contributions. Select two documents and open Compare documents for the field list, page views or extracted text. Use the transfer graph to inspect supporting records. The coverage panel lists verification gaps.
4. Enter a private reason in Officer review before recording a decision. Reviewers can confirm, recheck, dismiss, resolve, refer or recommend inspection. Parcel and copy classifications have separate review actions. A neutral request requires an explicit officer action. History and the existing AI Investigation version selector preserve earlier results.
5. Review changed evidence and decisions before internal sign-off. Manual citizen report publication remains separate. No risk score is automatically published.

**This assessment helps prioritize investigation. It does not establish fraud, legal ownership or document authenticity.** All weights and thresholds are configurable prototype heuristics requiring real-world validation.

## Architecture and data

The existing orchestrator controls eleven roles. Orchestration and planning select document processing, ownership, family, survey and discrepancy checks as relevant. The new risk agent then evaluates the available evidence. Evidence evaluation, recommendations and draft report preparation follow. Some cases have fewer than eleven selected tasks. The report remains private. The local engine calculates all scores. External model permissions remain separate and no risk payload was added to provider requests.

- [Agent registry](src/lib/investigation/catalog.ts), [task dependencies](src/lib/investigation/rules.ts) and [leased worker](src/lib/investigation/engine.ts) control ordering, checkpoints, retries and the investigation log.
- [Property and document comparison](src/lib/investigation/similarity.ts), [scoring and configuration](src/lib/investigation/risk.ts) and [persistence](src/lib/investigation/store8.ts) handle analysis. [OCR processing](ai-service/engine.py) stores visual signatures with encrypted page readings. [Structured extraction](ai-service/fields.py) includes schedule and state labels.
- [Department queue](src/components/department/Department.tsx), [case tabs](src/components/department/Case.tsx), [risk interface](src/components/department/Risk.tsx), [translations](src/lib/investigation/labels8.ts) and [styles](src/app/risk.css) provide the interface.
- [SQLite migration](src/lib/db.ts) adds schema 7 after a local backup. It adds risk_config, risk_assessments and risk_matches. The versioned run's protected memory stores component signals, incidents, source references and cached comparisons. risk_assessments stores an encrypted summary per run. The configuration record prevents reusing a version name with different scoring settings. Change its version when changing weights. Existing officer_actions, investigation_log and investigation_changes hold decisions, audit events and pending work.
- The new page is /department/risk. The existing /api/investigations endpoint serves authorized GET summaries, case detail, history and copilot tools. POST adds riskReview and riskRequest through [officer operations](src/lib/investigation/office.ts). Requests use the existing session, role, origin, assignment and current-run checks. No separate public risk API was added.
- [Copilot](src/lib/investigation/copilot.ts) adds get_risk_assessment, get_risk_factor_breakdown, get_conflict_evidence, get_document_similarity, get_transaction_conflicts, get_risk_coverage, compare_risk_versions, get_missing_risk_evidence and prepare_risk_clarification. These tools read stored evidence and cannot issue a decision.

## Calculation

| Factor | Maximum | Basis |
|---|---:|---|
| Recorded ownership | 25 | Same-period full interests. Formatting, spelling, initials and incompatible parties are distinguished. Maximum severity requires reviewed holder evidence. |
| Registration | 20 | Composite reference with office, year, number and category. Conflicting copies can trigger priority. |
| Transaction | 20 | Dates, seller, buyer, extent and interest. Check intervening acquisitions, cancellations, corrections and resale chains. |
| Boundary | 15 | Intersection divided by smaller area for trustworthy, incompatible claims only. The live provider is disabled and this factor remains unknown. |
| Extent | 10 | Absolute difference divided by larger extent after conversion to cents. The bands through 1%, 5%, 10%, 20% and above award 0, 2, 5, 8 and 10. |
| Copy differences | 10 | Only corroborated differences warrant escalation. A reviewer-confirmed difference may contribute 3 or 6. The 10-point forensic tier remains reserved. |

Each factor's awarded points equal its maximum times supported severity. The implementation maps rule tiers to points, derives severity and caps each factor. One incident contributes its strongest eligible signal. A dismissed or resolved signal is excluded. Other affected indicators can still apply. The stored record shows excluded signals and their reasons. Raw supported points stay on the original scale. A priority flag can escalate review without changing those points.

Coverage equals 100 times evaluated weight divided by applicable weight. Unknown and insufficient factors remain in the denominator. The calculator can exclude inapplicable factors, but the current worker conservatively keeps all six applicable. No evaluated factors means no numeric score. Below 50% coverage, the result is insufficient. From 50% to below 80% it is preliminary. At least 80% is substantial. Classification uses inclusive upper bounds of 20, 40, 60, 80 and 100 for low, moderate, high, very high and critical.

## Identity, similarity and privacy

Location and normalized survey identifiers precede interest comparisons. A distinct village or schedule prevents automatic alignment. Different subdivisions and historical references are kept separate. A possible match can be promoted by an officer. Rejecting a match prevents parcel-based scoring on recalculation. The matcher uses supplied location labels or identifiers, not a verified cadastral lookup.

Binary SHA-256 equality identifies duplicate uploads. The earliest representative remains in scoring. For newly processed pages, image orientation and grayscale normalization precede a normalized pixel digest, DCT perceptual hash and 4 × 4 region comparison. Changing pixels alone do not establish alteration. OCR similarity compares Unicode-normalized character trigrams. The structured comparison retains critical differences with source links. Visual and OCR signals each have weight 25, registration 25, property 15 and parties 10. Similarity divides by available signal weight only and normally needs two signals. Exact files receive 100 independently. Scores and coverage are separate. Only identical or pixel-matched page sequences can have linked navigation.

The cross-case check compares submitted parcel snapshots within the officer's assigned or unassigned queue. It does not inspect an unrelated private vault or another officer's assigned cases. Stored references are internal. The API rechecks scope on every read and returns only an opaque candidate token and match type. Cross-case candidates alone never earn points. The investigation log records the scoped search. The private review note never enters the neutral citizen request. The system does not merge cross-case identities or expose the other case's files.

## Reassessment

Citizen responses, scoped accepted annotations, completed replacement readings, officer corrections, match decisions and dismissal or resolution can enqueue a new run. A unique case key coalesces queued changes. Reassessment uses the previous version's pair cache when document versions, evidence and relevant decisions still match. Transfer comparisons depend on intervening records. Grouping and coverage are recalculated. Officer notification follows the completed run. A new document has no automatic discount. The previous assessment and review history remain available.

## Validation with fictional data

| Scenario | Observed result |
|---|---|
| 1. Renamed duplicate Patta | File identity 100. No extra points. |
| 2. Rescan | Synthetic matching text and similar image hashes gave a rescan candidate. A separate Python test exercised a resized generated image. |
| 3. Same survey, different village | Different property. No automatic conflicting-holder score. |
| 4. Muthu to Arun and Ravi | 2020 and 2022 transfers of the same 2.50-acre interest produced 15 transaction points and a priority flag. |
| 5. Legitimate resale | Linked seller and buyer sequence yielded zero transaction points. Mortgage excluded. |
| 6. Partial sales | Separate 1 and 1.50 acre portions did not escalate. An additional excess-portion test required a comparable starting record. |
| 7. Family applications | Joint interests did not automatically trigger priority. The scoped integration fixture used another same-parcel submission and reassigned it to another officer. It disappeared from results and access was denied. Separate real family accounts were not used. |
| 8. Land extent | 250 and 275 cents differed by 25 cents, approximately 9.09% and 5 of 10 points. |
| 9. Unreadable evidence | Empty readings produced no numeric assessment. Limited coverage could not become low risk. |
| 10. Corresponding copies | Different buyers on the same composite registration triggered a conflicting-copy flag. |
| 11. Updated evidence | A referenced cancellation or intervening reacquisition changed the transfer outcome in the rules fixture. Browser tests separately verified automatic evidence and decision versions. |
| 12. Phase 7 inheritance | The certificate request required approval. The citizen reply removed the missing-certificate finding and retained the 5 extent points. |
| 13. Overlap | A conflicting pair produced one strongest contribution of 20 points. Suppressed indicators were retained for inspection. |

The isolated browser suite exercised eleven tasks per full run using fictional PDFs. In one run, draining the remaining first-version work after setup and simulated lease recovery took 237 ms. The certificate reassessment took 254 ms. Two approved requests and two new sale records produced version 8 in 357 ms. The total was 20 points including the earlier 5-point extent discrepancy. A reasoned dismissal triggered version 9 in 172 ms, with 15 cached pair computations and the 5 extent points remaining. Previous results were preserved. These wall times include the final API read and exclude OCR, polling and human interaction. They are individual test observations.

- TypeScript, ESLint and Next.js production build passed. The new department page appears in the build output.
- 42 Node tests and 14 Python tests passed. Additional tests cover fractional thresholds, score caps, Unicode, weak matches, denominator handling, deterministic order, excess partial transfers, document references, boundary gates and source integrity.
- The Phase 1–7 login, OTP, property demo, applications, OCR and citizen regression suites passed. The property demo timed out once during sign-in and passed on a separate rerun. The department integration suite passed on its isolated port 3177, including access revocation, all nine risk copilot tools, worker logs, neutral requests, decisions, sign-off and history.
- Mobile and desktop screenshots were inspected. Horizontal overflow checks covered widths of 320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1366, 1440 and 1920 pixels. Tests drive the actual investigation steps directly, so the isolated worker badge can appear offline.
- During validation a coverage calculation produced a floating-point remainder at 55%. Multiplying the evaluated weight by 100 before dividing removed it. Incident grouping was refined so equivalent records carry a consistent incident identifier across rescans.

## Screenshots

| View | Desktop | Mobile |
|---|---|---|
| Centre | [1440](screenshots/office-risk-centre.png) | [390](screenshots/office-risk-centre-mobile.png) |
| Assessment | [1440](screenshots/office-risk-assessment.png) | [390](screenshots/office-risk-assessment-mobile.png) |
| Breakdown | [1440](screenshots/office-risk-breakdown.png) | [390](screenshots/office-risk-breakdown-mobile.png) |
| Compare | [1440](screenshots/office-risk-compare.png) | [390](screenshots/office-risk-compare-mobile.png) |
| Scans | [1440](screenshots/office-risk-scans.png) | [390](screenshots/office-risk-scans-mobile.png) |
| Graph | [1440](screenshots/office-risk-graph.png) | [390](screenshots/office-risk-graph-mobile.png) |
| Competing | [1440](screenshots/office-risk-competing.png) | [390](screenshots/office-risk-competing-mobile.png) |
| Coverage | [1440](screenshots/office-risk-coverage.png) | [390](screenshots/office-risk-coverage-mobile.png) |
| History | [1440](screenshots/office-risk-history.png) | [390](screenshots/office-risk-history-mobile.png) |
| Review | [1440](screenshots/office-risk-review.png) | [390](screenshots/office-risk-review-mobile.png) |
| Tamil | [1440](screenshots/office-risk-tamil.png) | [390](screenshots/office-risk-tamil-mobile.png) |

## Limitations and Phase 9 readiness

Ready for supervised demonstration and integration planning. Phase 9 has not started.

- Geometry is a tested numerical interface only. There is no authoritative survey geometry, live government feed or official-response ingestion. No new trigger for external official changes was tested. An officer must start a new run for changes outside the supported events.
- Parcel comparison uses available submitted fields. Cross-case matching uses the submitted parcel snapshot only. It does not compare private documents across citizens, infer kinship, or automatically import competing transfers from other cases.
- Document similarity uses available local OCR, up to 16,000 characters per file, and page-order image signatures. Earlier cached OCR may require reprocessing for visual signals. Coarse regions are crop-normalized, without full geometric registration. Real-world rescans, rotations and lighting variation need a representative benchmark. Two real photographs were not tested. Page controls synchronize only for known corresponding pages. The field table shows interpreted readings and the OCR view preserves the source text.
- Transaction extraction and graphing use the available structured records, generally one event per file. Multi-schedule deeds, ambiguous registration dates, partial ownership chains, multiple conflicting OCR readings and all possible encumbrances still require specialist review. Some review tiers are intentionally conservative. Graph edges use accessible HTML controls with scroll and zoom.
- The scope is a local prototype. Live model calls, official government actions, production key management, large queues, high document counts, independent Tamil language review and forensic performance were not validated. Pair comparison grows quadratically with file count. The optional model cannot set risk points.
