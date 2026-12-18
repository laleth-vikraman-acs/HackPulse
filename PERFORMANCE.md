# Local performance checks

Run from this project directory in PowerShell. Use one command at a time.

- **Local development** with the existing database and OTP simulator — `npm.cmd run dev:ai`
- **Production** after setting up the production configuration — `npm.cmd run build` then `npm.cmd run start:portal`
- **Benchmark** after a build — `npm.cmd run test:perf`. Results are in `.data/local-dev.json` and `.data/local-production.json`. The department regression suite also uses port 3177, so run it separately.

Both launchers run the site on 127.0.0.1 port 3174, one OCR worker and one investigation worker. The launcher reserves loopback port 3182, checks the site port and checks for worker heartbeats. Stop with Ctrl+C. Allow 30 seconds for heartbeats to expire before starting again.

Use a dedicated production database and existing production keys. Set DB_FILE, AUTH_SECRET (at least 32 characters), DOCUMENT_KEY (32 bytes encoded in base64), APP_ORIGIN (public HTTPS origin), OTP_PROVIDER=twilio, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID in the untracked .env.production.local or service environment. The HTTPS proxy must preserve Host and Origin. Keep the development database and real citizen records out of the benchmark.

## Measurements

Local Chrome, reduced motion, no throttling, fictional accounts, 201 applications, 1,000 extra officer notifications and three test PDFs. The production test uses temporary authenticated sessions issued in the fixture and does not send SMS. Load times are median navigation load events over three warmed visits after a first visit. LCP is the last observed sample, not a field percentile. Streaming, hydration and image decoding can continue after load. JS counts unique decoded Next.js scripts requested by the route, in bytes. Development results are from the final optimized build. Production results use the final build.

Route | Dev before ms | Dev optimized ms | Production before ms | Production after ms | Final LCP ms | JS before | JS after
---|---:|---:|---:|---:|---:|---:|---:
Home | 401 | 224 | 145 | 107 | 132 | 776110 | 675991
Citizen login | 340 | 152 | 116 | 61 | 80 | 631619 | 631843
Citizen dashboard | 424 | 223 | 157 | 108 | 156 | 765213 | 665225
Properties | 405 | 167 | 105 | 87 | 96 | 707919 | 708261
Document viewer | 349 | 192 | 88 | 49 | 172 | 662648 | 662898
Department dashboard | 514 | 173 | 168 | 98 | 120 | 814935 | 679794
Case details | 582 | 287 | 176 | 83 | 104 | 814935 | 794513

Measurement | Before | After
---|---:|---:
Citizen API ms | 18.0 | 11.4
Department API ms | 287.2 | 10.6
Case API ms | 34.4 | 6.0
Unread count query ms | 8.11 | 0.11
Idle investigation requests over 12.5 s | 3 | 0
Production Node RSS MiB | 170.3 | 249.6
Test registration and simulated OTP ms | 245 | 100
OCR batch including Python startup ms | 7275 | 5172
Investigation worker loop ms | 117 | 69

API samples use seven warmed requests per endpoint. The SQLite query uses 25 iterations. EXPLAIN QUERY PLAN changed from the inbox index on uid and seen to a covering lookup on aid, uid and seen. The dashboard now fetches scoped summaries in batches. The worker timings come from one fixture setup per run with AI_DEVICE=cpu. These do not measure CUDA or live provider performance.

The largest sampled layout shift total was 0.00007. The event observer recorded 24 ms on home and 24 ms on the case page during typing. Zero means no event reached the observer threshold. Field INP and long-term memory stability remain unverified. RSS is a single server snapshot excluding Chrome, the fixture and workers. Results vary with Windows memory pressure and background activity.

Application and document lists still use in-memory summaries for cross-list search, counts and filters. Inbox pages are server-side, and execution history renders in batches. Large queues still require summary generation to verify whether anything changed. The viewer caches up to eight original PDF page renders for up to 30 seconds per process. Each request rechecks access and the cache key binds actor, owner, scope, document, hash and page. Downloads and enhanced evidence bypass this cache.

The original run had a separate development server and idle local workers running. These were paused for the final run to relieve memory pressure. The baseline production server and final production server each ran alongside the test fixture. The timing deltas include these changes in machine load. An intermediate optimized run measured 167.8 MiB server RSS, a 222 ms department dashboard and a 14.2 ms department API. The production API figures are local end-to-end timings, including scheduling and network overhead. The final run used search typing in place of the baseline blank-area click. Browser checks confirmed streamed department pages redirect signed-out users to login.
