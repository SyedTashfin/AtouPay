# ATouPay — codebase analysis and release-readiness review

Snapshot: 2026-10-24, repo `SyedTashfin/AtouPay` @ `59886e6`, local clone `~/Projects/AtouPay`.
This is an engineering review, not a product pitch. Defects are listed with file paths so they can be fixed without re-discovery.

---

## 1. What the system is

A trilingual (FR / AR / EN) mobile app for rental operations with three roles:

| Role | Can do |
|---|---|
| `tenant` | redeem a unit invite, see the assigned unit, pay rent, upload a Bankily proof, view receipts, open support requests |
| `owner` | manage properties and units, invite tenants, confirm/review payments, pay the 10 EUR / 6-week access fee |
| `agency_admin` | onboard owners via invites, browse the support queue, review Bankily proofs, suspend users, read audit logs, mark owner access fees paid |

The commercial core is a strict separation: **tenants pay rent only, with zero fee and zero commission; owners pay a separate access fee.** That invariant is enforced in the backend ledger and asserted in tests.

---

## 2. Size and shape of the code

| Area | Files | Lines |
|---|---|---|
| `app/` (Expo Router screens) | 44 | 10,735 |
| `src/` (services, context, i18n, theme) | 73 | 14,318 |
| `backend/src/` (Fastify API) | 31 | 12,537 |
| `backend/tests/` | 3 | 5,344 |
| `docs/` | 12 | 2,147 |
| **Total** | **163** | **~45k** |

Fifteen files carry most of the mass, and they are the ones to be careful with:

```
5276  backend/src/services/backend-service.ts     ← single class, 57 public methods
4957  backend/tests/integration.test.ts           ← 66 tests in one file
1646  backend/src/routes/v1.ts                    ← 40 endpoints, schema-inline
1461  src/services/rentalData.ts                  ← reads + legacy direct writes
1295  app/(owner)/properties.tsx
1099  app/(tenant)/pay-rent.tsx
1057  src/context/AppProvider.tsx                 ← 20+ mirrored Firestore states
 942  backend/src/payments/paymentService.ts
 869  src/i18n/translations.ts
 865  src/services/backendApi.ts                  ← typed client for the 50 endpoints
 808  src/types/index.ts
 783  src/features/auth/RoleAuthScreen.tsx
 734  src/context/SessionProvider.tsx
 721  backend/src/repositories/firestore.ts
 660  backend/src/billing/ownerBillingService.ts
```

Stack: Expo SDK 54, React Native 0.81, React 19, expo-router 6, TypeScript 5.9 **strict**, Firebase JS SDK 12, Fastify 5 with TypeBox schemas, Firebase Admin 13, Node 22+ (backend).

No ESLint, no Prettier, no editorconfig, no `.nvmrc`, no frontend test runner. CI runs typecheck (mobile), typecheck + tests (backend) and nothing else.

---

## 3. Runtime architecture

```
Expo Router app ──┬── Firebase Auth (ID token)
                  ├── Firestore  (direct reads: properties, units, tenants,
                  │               tenantInvites, rentPayments, receipts, users)
                  └── Fastify API (all mutations, receipts, payments, billing)
                          │
                          ├── Firebase Admin SDK ── Firestore (authoritative writes)
                          ├── payment provider boundary
                          │      ├── simulated (default)
                          │      └── moosyl (tenant rent only, test-mode gated)
                          └── Resend (optional invite email)
```

Two backends coexist: Firebase (identity + reads + rules) and the Fastify service (every write that matters). The app authenticates with Firebase and sends the ID token; the API verifies it in a `preHandler` decorator.

**Endpoints: 50 total.** 40 in `routes/v1.ts`, 6 in `billing/ownerBillingRoutes.ts`, 4 in `payments/paymentRoutes.ts`.

Public, by design:
- `GET /v1/legal/terms`
- `GET /v1/receipts/verify/:token` — receipt QR verification
- `POST /v1/support/recovery-request` — locked-out users cannot authenticate
- `POST /v1/webhooks/moosyl` — HMAC-verified inside the provider
- `POST /v1/tasks/manual-proof-reminders/run` — guarded by the `x-internal-task-secret` header (`routes/v1.ts:1055`), not by Firebase auth

Everything else requires a Bearer token **and** a role check inside the service layer.

---

## 4. Data model

Firestore collections (from `firestore.rules` + repository):

`users`, `agencies`, `owners`, `properties`, `units`, `tenants`, `tenantInvites`, `ownerAccessInvites`, `rentPayments`, `receipts`, `notifications`, `auditLogs`, `supportRequests`, `legalDocuments`, `userTermsAcceptances`.

Live DEV data today: 61 users, 21 agencies, 18 owners, 15 properties, 18 units, 12 tenants, 13 rent payments, 8 receipts, 35 notifications, 18 audit logs, 8 support requests, 22 owner access invites. `paymentIntents` and `paymentWebhookEvents` are **empty** — the Moosyl path has never run.

Ledger invariants that must never regress (enforced in `payments/paymentService.ts`, asserted in `tests/integration.test.ts`):

```
tenantFeeAmount = 0
platformRentFeeAmount = 0
agencyFeeAmount = 0            (legacy field, kept for compatibility)
commissionRate = 0
ownerNetAmount = rentAmount
ownerReceivableAmount = rentAmount
```

Owner access fee is a **separate object**: 10 EUR per 42 days, 7-day grace, never on rent screens, rent receipts or rent ledgers.

---

## 5. Payments — the honest status

| Path | State |
|---|---|
| Simulated rent payment | works, generates a real receipt |
| Bankily manual proof (tenant uploads proof → owner/agency reviews → receipt) | works, exercised in QA on 2026-05-17 |
| Moosyl intent + webhook | **written, never executed against a real payload** |
| Owner access fee | manual agency confirmation or simulated; no provider |
| Refund / dispute / reconciliation | not implemented |

Moosyl flow as coded: `POST /v1/payments/:id/intent` → idempotent `paymentIntents/{intentId}` → provider call with secret key → safe fields returned to the app → app polls `GET /v1/payments/:id/status` → rent marked paid only on backend-confirmed state or a verified webhook → receipt issued exactly once.

Webhook handling is real, not decorative: raw body is captured in `app.ts` `preParsing` (needed for HMAC over the exact bytes), signature is verified by the provider, every attempt is stored in `paymentWebhookEvents`, duplicates are idempotent, amount/currency mismatches are rejected (`paymentWebhookService.ts:95-146`).

Safety gates present: `PAYMENT_PROVIDER=simulated|moosyl`, `PAYMENT_LIVE_MODE=false`, and a live rollout requires `PAYMENT_PROVIDER_LIVE_ACK=I_UNDERSTAND_LIVE_MONEY_MOVEMENT`. Config tests cover the bypass cases.

What is missing for real money: a captured sandbox payload to replace parser assumptions, merchant-of-record decision, fee schedule, payout timing, refund/dispute handling, and a reconciliation view.

---

## 6. Identity, access, and trust controls

- Firebase Auth: email/password, Google, email verification, reset, phone number enabled in the project.
- Role lives on `users/{uid}.role`; `POST /v1/profile/bootstrap` resolves it (an agency credential always resolves to `agency_admin` regardless of which public path it entered by).
- Owner onboarding is agency-gated: an `ownerAccessInvites` code is required; owners cannot self-activate.
- Access suspension is separate from rent — a suspended owner still cannot block a tenant's rent receipt (test: "suspended owner billing blocks owner writes while tenant receipts remain readable").
- Terms of use are versioned server-side (`legalDocuments`, current `2026-04-23.1`) with per-user acceptance records.
- Local app PIN (`src/services/appPin.ts`) using SecureStore, plus `NSFaceIDUsageDescription` on iOS.
- Audit log + notifications are backend-owned records. **They are not push notifications** — no Expo push token registration exists anywhere in the code.

---

## 7. Client internals

- State: `SessionProvider` (auth/session) + `AppProvider` (1,057 lines holding roughly 20 mirrored Firestore collections in `useState`). Every read is loaded into app-level state and refreshed manually; there is no query cache, no optimistic layer, no subscription model beyond Firestore listeners in `rentalData.ts`.
- Reads bypass the API — the app queries Firestore directly with security rules (`src/services/rentalData.ts`). Writes go through `backendApi.ts` **when** `isBackendEnabled` is true.
- i18n: `translations.ts` with a semantic key map plus a phrase map; coverage check passes at en=333, ar=328 (5 strings fall back to English).
- Theming: `src/theme` tokens; single light theme, no dark mode.
- Navigation: 44 route files, typed routes enabled.

---

## 8. Defects and risks (ranked)

> **Status 2026-10-24:** items 1 (keystore), 2 (fail-open switch), 3 (iOS usage string), 6 (versionCode) are fixed in the working tree; see §8a. Items 4, 5, 7–14 still open.

### 8a. Fixed in this session

| Fix | Where | Verification |
|---|---|---|
| Production builds now refuse to configure without the backend switch | `app.config.js` (config-eval throw) + `src/config/env.ts` (startup throw) | `APP_VARIANT=production` without the flag exits 1 with "production build refused"; with the flag it configures. Added as a CI job. |
| Preview profile forced onto the backend | `eas.json` (preview env) | config diff |
| iOS photo-library usage string added; stale Google OAuth scheme from the old project removed | `ios/ATouPayDev/Info.plist` | `plutil -lint` OK; the string is present in the built `.app` bundle and in the installed simulator app |
| Play upload builds can no longer be debug-signed | `android/app/build.gradle` — `signingConfigs.release` from env, `bundleRelease` throws without a real keystore | `./gradlew :app:bundleRelease --dry-run` fails with the intended message; `:app:assembleRelease --dry-run` still configures |
| `versionCode` aligned with `app.config.js` (6) | `android/app/build.gradle` | gradle config resolves |
| Node pinned | `.nvmrc` (22) + `engines` in root `package.json` | — |
| CI now runs the i18n check and asserts the release gate still fires | `.github/workflows/ci.yml` | to be confirmed on the next push |

Still open below.

### P0 — blocks a store release

1. **Release APK is signed with the debug keystore.** `android/app/build.gradle:128-131` sets `signingConfig signingConfigs.debug` in the release block. No upload key exists. Play requires a real upload key (or Play App Signing enrollment).
2. **The backend switch fails open.** `isBackendEnabled` is `useBackend === true` (`src/config/env.ts:94`) and `app.config.js` defaults `useBackend` to **false** when the env var is absent. A production build without `EXPO_PUBLIC_USE_BACKEND=true` silently runs the legacy path that writes straight to Firestore from the client (`rentalData.ts:517`, `:577`, `:543`, `:625`, `:707`, `:784`, `:874`, `:949`, `:1018`, `:1144`). That path bypasses every backend invariant, including the zero-fee ledger and the owner-access gate. Must become a build-time hard failure for the production variant.
3. **iOS payment-proof upload will crash.** `app/(tenant)/pay-rent.tsx:331` calls `ImagePicker.requestMediaLibraryPermissionsAsync()`, but the committed `ios/ATouPayDev/Info.plist` has no `NSPhotoLibraryUsageDescription`. The expo-image-picker config plugin would add it on a fresh prebuild, but builds come from the committed native folder. Missing usage strings terminate the app on request.
4. **No release keystore / signing strategy for iOS either** — no distribution certificate, no provisioning profile, no EAS credentials (`eas whoami` → not logged in).
5. **Google Sign-In cannot work on iOS.** Only the web client ID is configured. The Firebase project registers a web app and one Android app — **no iOS app**, no `GoogleService-Info.plist`, no iOS OAuth client. The bundle also carries a stale OAuth URL scheme for `159001020875-…`, which belongs to a different/older project (current project number is `643219231150`).

### P1 — will bite during or right after launch

6. **`versionCode` drift.** `app.config.js` says 6, `android/app/build.gradle` says 5, `versionName` 1.0.0 in both. Prebuild will overwrite gradle, but any build from the committed android folder produces the wrong code. Needs one source of truth plus a release checklist.
7. **No `google-services.json`** in `android/app`. Fine for the Firebase JS SDK, blocking for FCM/push, which the product will need.
8. **No privacy manifest for the app target** (`PrivacyInfo.xcprivacy` exists only inside Pods). Apple requires one; AsyncStorage's UserDefaults use needs the required-reason API declaration.
9. **No lint gate.** ESLint/Prettier absent, CI is typecheck + tests only; dead code and unused imports accumulate silently.
10. **Frontend has zero automated tests.** Payments, invite redemption, and role routing are covered only by manual QA screenshots from May.
11. **Demo credentials in the committed build config.** `eas.json` `client-demo` profile carries `EXPO_PUBLIC_CLIENT_DEMO_PASSWORD=AtouPayDemo2026` in a public repository, and the profile embeds it into the bundle. Acceptable only while these are throwaway demo accounts; must not leak into a production profile.
12. **Node version unpinned.** Local 25, CI 22, `nvm` has 24. RN 0.81 is validated on 20/22. Add `.nvmrc` = 22 and an `engines` field at the root.
13. **`backend-service.ts` is a 5,276-line god object** with 57 methods across auth, inventory, support, payments, billing, receipts. Any change risks unrelated surfaces; splitting it is the single highest-leverage refactor.
14. **Hybrid data access is permanent debt.** Direct Firestore reads mean the rules are a second authorization system that must stay in sync with the backend's role logic. Rules are 373 lines and hand-maintained.

### P2 — product gaps

15. Push notifications (only in-app records exist).
16. Phone-sign-in/recovery is scaffolded, not functional as a login method (`phoneOtp.ts` exists; the Firebase project has phone auth enabled).
17. Arabic needs RTL visual QA; 5 strings are untranslated.
18. No dark mode.
19. Refund, dispute, reconciliation, payout reporting — all absent.
20. Two stale Dependabot PRs (#24, #25); Expo SDK is two majors behind current.

---

## 9. Store-readiness audit

### Android / Google Play

| Item | State |
|---|---|
| Application ID | `com.atoupay.mobile.dev` for dev, `com.atoupay.mobile` for production variant (from `app.config.js`) |
| Upload key | **missing** (debug keystore in use) |
| versionCode | 5 in gradle vs 6 in config — must be sequential and monotonic for every upload |
| targetSdk | inherited from Expo SDK 54 root gradle — verify against Play's current requirement before first upload |
| Permissions | clean: INTERNET only, everything else actively removed via `tools:node="remove"` |
| Data safety form | not prepared — collects email, name, phone, address, payment reference, proof images |
| Privacy policy URL | **does not exist** |
| Store listing | no assets beyond in-app screenshots; no feature graphic, no short/full description |
| App signing | Play App Signing not enrolled |
| Billing policy | **owner access fee is a digital subscription-like charge for app functionality → Play Billing is generally required** unless the user is a business acting outside the app (Play's B2B exemption is narrow and enforced inconsistently) |

### iOS / App Store

| Item | State |
|---|---|
| Bundle ID | `com.atoupay.mobile` (production variant) — not registered anywhere yet |
| Signing | no certificate/profile; EAS not logged in |
| Usage strings | Face ID present; **photo library missing**; camera not needed (library-only picker) |
| Privacy manifest | missing at app target |
| Firebase iOS app | **not registered** → no Google Sign-In, no FCM |
| App Store policy | same billing problem as Play; Apple 3.1.1 requires IAP for digital goods consumed in-app, with narrow exceptions (3.1.3(e) enterprise services, 3.1.3(f) free-standing services) |
| Review risk | the app shows a payment flow for rent; reviewers will ask whether real money moves. Answer must be consistent with what the build actually does — today: simulated/manual proof |

**The single decision that shapes the release plan: how the owner access fee is charged.** Three viable shapes:

- **B2B / outside-app billing** — invoice the agency, not the owner, and remove any in-app purchase CTA for the fee. Cleanest policy position; changes the business model slightly.
- **In-app purchase** — Play Billing + StoreKit, 15–30% cut, and the fee must be described as a subscription. Heaviest work, worst economics.
- **Manual/external reconciliation** — agency records payment outside the app (what the code does now). Works only if the app never links out or prompts for payment of the fee.

---

## 10. Working on it — day to day

Current local setup (verified working):

```bash
# backend (real DEV Firebase project)
cd ~/Projects/AtouPay/backend && npm run dev        # :3001

# Metro — must NOT use 8081 on this machine: 127.0.0.1:8081 is an unrelated
# ssh forward to a remote Apache server, and the simulator resolves localhost
# to 127.0.0.1, so the dev client would talk to Apache instead of Metro.
cd ~/Projects/AtouPay && npx expo start --dev-client --scheme atoupay --port 8082

# iOS simulator (Xcode 27 workaround)
METRO_PORT=8082 ./scripts/dev-ios.sh                # build + install + launch dev client
```

Metro's bundle endpoint is the expo-router virtual entry
(`/.expo/.virtual-metro-entry.bundle?platform=ios&dev=true`); `/index.bundle`
404s by design in this project. A plain `xcrun simctl launch` reconnects to the
last used dev server without prompting; the very first connection needs one tap
on iOS's "Open in ATouPay Dev?" alert.

Env already in place: `.env.local` (Firebase web config, `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3001`) and `backend/.env` (service account at `~/.hermes/credentials/atoupay-dev-sa.json`).

Verification gate before any commit:

```bash
npm run typecheck && npm run i18n:check
cd backend && npm run typecheck && npm test && npm run build
```

Android: AVD `Pixel_8_API_34` exists; Java 17 at `/opt/homebrew/opt/openjdk@17`. `npm run android` handles the env, then `adb reverse tcp:3001 tcp:3001` so the emulator reaches the local API.

Known environment quirks:
- `npx expo run:ios` is broken on Xcode 27 (no `Simulator.app`); use `scripts/dev-ios.sh`.
- `ios/Podfile` `post_install` now raises every pod's deployment target to 15.1 — required by Xcode 27, and it must stay when pods are regenerated.

---

## 11. Recommended sequence

**Phase 1 — make it shippable, cheaply (1–2 sessions)**
1. Fix the fail-open backend switch: production variant must hard-fail when `EXPO_PUBLIC_USE_BACKEND !== 'true'` (or delete the legacy Firestore write path entirely — better).
2. Add `NSPhotoLibraryUsageDescription` and align the iOS config with `app.config.js`.
3. Single source of truth for `versionCode`/`versionName`; add a release script.
4. Generate a release keystore, enroll Play App Signing, log in to EAS, register the iOS bundle ID.
5. Add ESLint + Prettier and wire them into CI; add `.nvmrc`/`engines`.

**Phase 2 — close the product gaps that block a pilot**
6. Register the iOS Firebase app + Google OAuth iOS client; verify Google Sign-In on both platforms.
7. Decide the owner-fee billing model (see §9) — this gates the store submission, not the code.
8. Capture real Moosyl sandbox payloads; run the webhook replay against a deployed environment.
9. Add a smoke test layer for the app (Maestro over the simulator is the cheapest fit for this stack) covering login → invite redemption → rent payment → receipt.

**Phase 3 — production hygiene**
10. Split `backend-service.ts` by domain (inventory, support, payments, billing, receipts) behind the existing route contracts.
11. Move sensitive reads behind the API and shrink the Firestore rules to defense-in-depth rather than a second authorizer.
12. Monitoring + runbook: structured logs already exist (pino); add error alerting on webhook failures and payment state transitions.
13. Push notifications (needs `google-services.json`, APNs key, token registration, opt-in UX).

**Deferred, deliberately:** dark mode, refunds automation, payout reporting, RTL polish beyond QA.
