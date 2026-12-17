# Phase 5 engineering report · e-Nizha_Thozhan

## Using the workspace

[Windows installation, environment settings, CUDA, Tamil data and benchmark commands](ai-service/README.md)

Start the main website and worker with `npm.cmd run dev:ai`. Open [the portal](http://127.0.0.1:3174), sign in, then open a saved property document or attach a fictional document to an application. Wait for the draft to save. Select **Analyze**. The separate demo on port 3176 does not share this queue.

1. Watch page progress or leave the tab and come back. Reuse a completed analysis, retry a page, or change the OCR language and restoration task.
2. In the summary, check the heading and missing information. Select a field citation to inspect its page and available line coordinates. Inspect original text before relying on a normalized value. Compare the original with the enhanced page when restoration ran.
3. Select related records within the same context. Ask Nizha AI about names, extent, survey references or unclear details in English or Tamil. Local answers use matching rules and cited fields. Read-aloud depends on a matching local browser voice.
4. Suggest a correction with a reason. Submitted documents are accessible through the [department queue](http://127.0.0.1:3174/department/applications) under existing review permissions. A reviewer can inspect the underlying reading and accept a scoped correction. The original and its citation stay intact. Private chat history remains separate.

## How the analysis works

- Next.js verifies the session, role, document and property or application relationship. SQLite schema version 4 adds processing jobs, page results, stage logs, annotations, discussions, external consent records and worker health. Analysis payloads, enhanced image data, annotation content and messages use the existing encryption helpers. Job metadata and timestamps remain queryable.
- The Node consumer claims a single page at a time using a renewable lease and checks the source hash. A stale lease is reclaimable after 20 seconds with bounded attempts. Completed pages survive interruption. Cancellation prevents stale results from being committed. Queue identity includes the owner, file, hash and settings. Use an explicit retry if model availability changes.
- A long-lived Python subprocess receives documents over a private pipe. PDFium reads embedded text where usable. For image pages, Tesseract reads the original and the quality checks guide orientation, deskewing, illumination correction, denoising, sharpening, contrast and thresholding. Degraded pages get a second reading. Disagreements remain visible and lower confidence. Unreadable pages can yield a partial result.
- Bilingual heading and label rules produce typed fields, quoted lines, reading method, page references and boxes where available. Confidence is heuristic. Repeated survey entries remain separate. Area differences require matching parcel, location, date and full interest with unambiguous units. An accepted correction affects interpreted answers while retaining original evidence. Property annotations stay in their original context.
- Optional OpenAI questions use [image inputs](https://developers.openai.com/api/docs/guides/images-vision) and [structured output](https://developers.openai.com/api/docs/guides/structured-outputs). The server checks the quoted text against indexed source lines and records consent. External explanations still require review. Ordinary processing stays local.

## Research and model provenance

The [Tamil Simple OCR source](https://github.com/digital-tamil/tamil-simple-ocr/tree/08b88da38358479d2f009d98c09bff0edbf51408) informed the PDFium and Tesseract design. The reviewed revision lacked a clear reuse grant, so the Python pipeline was implemented independently. [DocRes](https://github.com/ZZZHANG-jx/DocRes) is optional and loaded from the pinned upstream checkout. See the [MIT notice](ai-service/DocRes-LICENSE.txt). The installer uses the two published checkpoint hashes from the [demo revision](https://huggingface.co/spaces/qubvel-hf/documents-restoration/tree/e9d734906ea26ec569a8daeac0bfd14f495990ab). Review checkpoint redistribution terms separately before distributing weights. The source archive excludes them.

## Measurements on fictional documents

The 13 fixtures contain 14 pages. They cover a clear Tamil Patta, mixed Chitta, digital EC, blur, fading, shadows, rotation, missing content, repeated surveys, conflicting extents, variant Tamil names, a two-page deed and a blank page. Expected labels and values were defined in [the fixture generator](tests/fixtures.mjs). [Benchmark code](ai-service/bench.py) and per-fixture results are included for [OpenCV](ai-service/benchmark.json) and [DocRes](ai-service/docres-benchmark.json).

| Measure | Observed result |
| --- | --- |
| Original Tamil character error rate | 4 / 165 (2.42%) |
| Original English letter error rate | 193 / 826 (23.37%) |
| First-page classification including unknown | 13 / 13 (100%) |
| Expected survey values found exactly | 12 / 13 (92.31%) |
| Expected holder names found exactly | 11 / 11 |
| Expected area values found exactly | 12 / 12 |
| Unexpected survey, holder or area outputs | 1 / 36 |
| Values missing from their own quoted source | 0 / 82 |

Both runs had the same aggregate field results. Exact match counts the presence of an expected normalized value, including competing readings. A quoted OCR error can still pass the substring check. These results quantify performance on a small synthetic set only.

Character error rate uses summed Levenshtein edits divided by reference characters after normalization. It counts Tamil block characters and case-sensitive ASCII letters separately, excluding digital PDFs. Digits and spaces are excluded from the English metric. Only four degraded English images had paired original and enhanced readings.

| Same four images | Errors per 408 letters | Error rate |
| --- | --- | --- |
| Original | 192 | 47.06% |
| OpenCV path | 0 | 0% |
| DocRes path | 9 | 2.21% |

OpenCV is the default based on these results. The DocRes path includes shared orientation and deskew steps. The samples do not establish improvement for damaged Tamil records. No external multimodal benchmark was run because a provider key was unavailable.

| Full run | Sum of page times | Peak PyTorch allocation |
| --- | --- | --- |
| OpenCV with CUDA illumination where applicable | 8.312 s | 31 MiB |
| DocRes enabled, 640 px limit | 19.751 s | 2,505 MiB |

The laptop used an NVIDIA GeForce RTX 4050 Laptop GPU, driver 610.91 and PyTorch 2.11.0+cu128. Tesseract 5.5.4 ran on CPU. The DocRes run used CUDA for four degraded fixtures, including a first blur pass of 11.156 s with model loading. Deblurring, deshadowing and appearance ran in the benchmark. Binarization, dewarping and end-to-end restoration also produced output in separate CUDA smoke tests. These times exclude interpreter startup, browser upload and queue wait. Peak allocation excludes other GPU processes. Each table represents individual runs, with no latency percentile estimate.

## Screenshots

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Workspace and AI summary | [Desktop](screenshots/ai-workspace.png) | [Mobile](screenshots/ai-workspace-mobile.png) |
| Original and restored comparison | [Desktop](screenshots/ai-comparison.png) | [Mobile](screenshots/ai-comparison-mobile.png) |
| Extracted fields | [Desktop](screenshots/ai-fields.png) | [Mobile](screenshots/ai-fields-mobile.png) |
| OCR text | [Desktop](screenshots/ai-text.png) | [Mobile](screenshots/ai-text-mobile.png) |
| Nizha AI conversation | [Desktop](screenshots/ai-chat.png) | [Mobile](screenshots/ai-chat-mobile.png) |
| Tamil explanation | [Desktop](screenshots/ai-tamil.png) | [Mobile](screenshots/ai-tamil-mobile.png) |
| Department viewer | [Desktop](screenshots/ai-department.png) | [Mobile](screenshots/ai-department-mobile.png) |

## Changes and verification

- Interface and integration files include src/app/intelligence, src/app/ai.css, src/components/Studio.tsx, Analyze.tsx, land/Records.tsx and requests/{Request,Upload,Viewer}.tsx.
- The server and queue changes are in src/app/api/intelligence/route.ts, src/lib/{db,jobs,intelligence}.ts and scripts/{worker,start-ai}.mjs.
- Local processing and installation are in ai-service/{worker,engine,fields,restoration,bench,test_engine}.py, requirements.txt and scripts/setup-ai.ps1. Supporting changes include package scripts, test runner, environment example, ignore rules, documentation and screenshots.
- Tests include tests/{fixtures,intelligence,intelligence-unit}.mjs. The isolated Chrome run exercises actual OCR, stale lease recovery, cancellation, access boundaries, a correction and the department viewer. The desktop and narrow layouts use fictional data.

TypeScript, ESLint, 22 Node tests, 13 Python tests, the earlier portal and request Playwright suites, the new document integration and Playwright suite, and the production build passed. SQLite integrity returned ok. The main homepage and department login returned HTTP 200. Worker health reported Tamil, English, orientation detection, CUDA and a verified checkpoint. A newly started worker loads the network only on demand.

Fixes included withholding area calculations when optional subdivision evidence was ambiguous, skipping redundant second passes on clear pages in the default OpenCV path, setting UTF-8 for the external child process on Windows and limiting Next.js tracing of the independently installed Python executable. The rebuilt application emitted no tracing warning. The local installation used individual dependency and model setup steps. The combined installer has yet to be exercised on a clean Windows machine.

## Readiness for Phase 6

The local prototype is ready for the next development phase. Keep human review in the workflow. Confidence levels have no statistical calibration. Complex tables, handwriting, spelling variants and cropped scans need more representative evaluation. A citation verifies the text location only. Neither an extracted name nor a reviewer annotation establishes ownership.

Some technical controls retain English labels. Local questions cover supported intents and return complete responses. There is no token streaming. Live external responses, speech on every device, concurrent production load and recovery from a machine crash during temporary image processing remain unverified. Before public deployment, evaluate authorized real examples, refine access and retention controls, isolate native file parsing and model execution, and validate backups, deletion and operational monitoring. No Phase 6 functionality was started.
