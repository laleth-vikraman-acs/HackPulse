
## Team Name : HackPulse

The [Phase 8 workflow and engineering report](PHASE8.md) covers the Risk & Conflict Centre, scoring configuration, privacy limits, demonstrations and test results. Run `npm run test:department` for the department workflow on isolated port 3177.

See the [Phase 7 engineering report](PHASE7.md) for the investigation workflow, configuration and verification. Run `npm run dev:ai` to start the portal and both local workers after setup.

## Team Members

1. **Laleth Vikraman A C S**
   - GitHub: [laleth-vikraman-acs](https://github.com/laleth-vikraman-acs)

2. **Visvapriyan P**
   - GitHub: [Visvapriyan23](https://github.com/Visvapriyan23)

3. **SHYLESH PRIYAN B**
   - GitHub: [shyleshpriyan222-png](https://github.com/shyleshpriyan222-png)

4. **Vigneshwaran M**
   - GitHub: [vigneshwarann901-art](https://github.com/vigneshwarann901-art)

---

# e-Nizha_Thozhan

Your Digital Land Companion · உங்கள் நிலம், எங்கள் வழிகாட்டுதல்.

Independent Tamil Nadu land-record guidance prototype. [Phase 4](PHASE4.md) adds bilingual application forms, private evidence and an internal department queue. Back up the server document key separately from the database. See [the Phase 3 guide](PHASE3.md) for demo instructions and coverage. Verifying a phone confirms access to that number only. It does not verify identity, title or government records.

[Phase 6 citizen portal report and walkthrough](PHASE6.md) covers the dashboard, department requests, private vault, reports and new browser tests.

[Phase 5 setup, results and screenshots](PHASE5.md) covers Tamil and English document analysis. Use `npm run dev:ai` after configuring Python.

## Start locally

Use Node.js 26 (tested on 26.15.0), npm and a single writable local filesystem. The server uses Node's SQLite and Argon2id APIs. From the project directory run

```powershell
npm install
node scripts/local.mjs
npm run db:init
npm run dev
```

Skip the second command if .env.development.local already exists. It generates a random secret from .env.example and refuses to overwrite your configuration. Open http://127.0.0.1:3174 exactly. The origin check includes the hostname and port.

The database defaults to .data/local.sqlite. Initialization applies the versioned schema in src/lib/db.ts under a write transaction. It also happens on first use. The command is safe to repeat. Back up the database before schema changes. Keep the database, its WAL files, environment files and server keys private.

## Try the citizen flow

1. Select a service on the homepage and choose registration. Use a fictional name such as R. Muthu or ரா. முத்து and the simulator input 9000000001 or 9000000002. Use only sample details. No text messages are sent in this mode.
2. Give consent and continue. Read the six digits in the gold local development SMS inbox on the verification screen. Type or paste the code. The timer is five minutes. A resend is available after 60 seconds. Five unsuccessful checks lock a challenge. A number can request up to six sends per hour.
3. Continue to the selected service. Log out and use the same number on Citizen Login to return. Wait at least one minute between sends, including after success. Registering an existing number signs in to its original account after verification and keeps its original details.
4. Switch English and Tamil using the language menu. The interface language is stored in localStorage. Pending application changes use temporary sessionStorage until saved. Account language is set during registration. A pending challenge survives refresh in the same browser for the same purpose and service.

The local inbox requires development mode, explicit provider selection, a loopback APP_ORIGIN and a DEV_MOBILES allowlist. Never use real personal information in simulator mode. Keep the development server bound to loopback.

## Provision a local department operator

Use a separate PowerShell window in the project folder. The command prompts for a password of 16 to 128 characters without putting its value in shell history. Choose a unique ID, display name and email. Never commit a password.

```powershell
$env:DEPT_ID = 'DEMO-OFFICE'
$env:DEPT_NAME = 'Demo Officer'
$env:DEPT_EMAIL = 'office@example.test'
$credential = Get-Credential -UserName $env:DEPT_ID -Message 'Set the demonstration password'
try {
  $env:DEPT_PASSWORD = $credential.GetNetworkCredential().Password
  npm run department:create
} finally {
  Remove-Item Env:DEPT_PASSWORD -ErrorAction SilentlyContinue
  Remove-Variable credential
}
```

Visit /department/login and sign in with the ID or email. The script only creates accounts. It refuses duplicate identifiers. No public registration or shared default department credential exists. The officer role is provisioned on the server. Accounts can be disabled by setting users.active or department_profiles.active to 0 in an authorized database administration session.

## Twilio Verify

Use a separate, clean database for real SMS. Never reuse simulated accounts or sessions. Set these server-side variables using your secret manager or private environment file, then restart the server.

- Set OTP_PROVIDER to twilio and remove DEV_MOBILES.
- Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID. Create a Verify service with six-digit SMS codes and enable the intended destination in its messaging settings. Check sender, trial account, India delivery and consent requirements with the provider before sending any messages.
- Set DB_FILE to a private, persistent path different from the development database. Set APP_ORIGIN to the exact external origin without a trailing slash. Provide a random AUTH_SECRET of at least 32 characters for the local simulator only.
- For production builds use npm run build and npm start behind HTTPS. Preserve the original Host header. Production requires a separate database and secure cookies. The CLI accepts exported DB_FILE. Do not load local demo configuration on a production server.
- Use an approved recipient to test delivery, rejection, resend, expiration and provider errors. The app checks the provider verification SID, applies a local five-minute deadline and requests cancellation of a prior pending verification before resending. The provider can impose additional limits. There is no simulated fallback.

See [Twilio Verify start and cancel](https://www.twilio.com/docs/verify/api/verification), [verification checks](https://www.twilio.com/docs/verify/api/verification-check) and [provider rate limits](https://www.twilio.com/docs/verify/api/rate-limits-and-timeouts). Live SMS delivery has not been tested.

## Structure and verification

- src/config/brand.ts defines the visible brand. src/config/services.ts contains the eight allowlisted routes, suggested fields and optional documents. src/config/requirements.ts supplies Tamil labels.
- src/lib/db.ts and src/lib/auth.ts handle SQLite records, transactions and authentication. src/lib/session.ts resolves the account on every guarded request. Cookie tokens are random, stored hashed and expire after eight hours. POST /api/auth checks the origin and JSON content type. GET /api/profile/[role] returns only the current user's matching profile.
- src/components contains shared homepage, account, OTP and portal UI. The Next.js App Router serves citizen and department pages separately.
- Run npm run typecheck, npm run lint, npm run test:unit, npm test, npm run test:requests and npm run build. The Playwright suite needs installed Google Chrome and a free port 3175. It creates a temporary SQLite database with fictional accounts, uses a random department password and writes screenshots to screenshots/. Expiration and cooldown checks advance timestamps in that test database. No live SMS credentials are used.
- Citizens can save and reuse properties. Service pages prepare requirements for a selected property. Citizen submission and officer review are internal. Government filing and verification remain unavailable.

## Before deployment

This is a single-host development architecture. The SQLite repository uses synchronous operations and shared request limits. Review distributed throttling, recovery, audit retention, backups, cleanup of expired pending records, provider delivery and privacy requirements before deployment. Obtain an independent security assessment. The simulator and browser tests do not establish production readiness.
