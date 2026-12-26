# ATouPay

[![CI](https://github.com/SyedTashfin/AtouPay/actions/workflows/ci.yml/badge.svg)](https://github.com/SyedTashfin/AtouPay/actions/workflows/ci.yml)

**A rental-payment workflow prototype for tenants, property owners and agencies.** ATouPay brings rent-payment records, tenant onboarding, receipts and support requests into one mobile experience, so participants can see what has been recorded and what needs attention.

This is a payment-first mobile MVP, not a released payment service. Payment settlement is simulated by default; integrations for a provider sandbox and manual payment evidence have separate boundaries. No production settlement, banking certification, security certification or live adoption is claimed.

## Product workflow

1. An agency administrator invites an owner and controls account access.
2. The owner creates properties and units, then generates a tenant invitation.
3. The tenant redeems the invitation and opens the rent-payment workflow.
4. The backend records a payment state and issues a receipt for eligible confirmed or simulated records.
5. Agency, owner and tenant roles can review relevant records and raise support or dispute requests.

A receipt verifies a matching record in this system; it is not independent proof of bank settlement. Phone-based recovery, push notifications and production settlement are not enabled by default.

## Architecture

```text
Expo Router / React Native (FR / AR / EN)
    │
    ├── Firebase Authentication ── identity
    ├── Firestore + Security Rules ── reads
    └── Fastify API ── authenticated write workflows
          ├── Firestore repository
          ├── simulated payment / Moosyl sandbox adapters
          ├── receipt issuance and verification
          └── optional e-mail, support and event records
```

The API isolates provider-specific behavior behind a payment adapter. Access gating, receipt records and support operations are exercised through an in-process backend test suite with fixtures and fake dependencies. The mobile app uses Expo and React Native with existing native iOS/Android projects.

## Engineering decisions

| Decision | Why it matters | Trade-off and remaining work |
| --- | --- | --- |
| Keep Firebase Auth/Firestore and move sensitive writes into Fastify | Reuses the existing identity/data model while centralizing role checks and payment-state transitions in [the API](backend/src/app.ts). | The app still has selected direct Firestore reads; rule execution and native flows need emulator/device coverage. |
| Separate [payment adapters](backend/src/payments/providers) from [receipt and payment services](backend/src/payments) | Allows a repeatable simulated flow and a separate sandbox integration without treating a client success screen as settlement. | Pending provider reconciliation, money-movement approval and live operational controls cannot be inferred from local tests. |
| Use [repository interfaces](backend/src/repositories/types.ts), fake identity and fixtures in [integration tests](backend/tests/integration.test.ts) | Tests role boundaries, payment status and duplicate callbacks through the HTTP application without external accounts. | Fast verification is not a substitute for provider sandbox, Firebase rules and native E2E tests. |

These are scope and reliability choices; time saved, customer adoption and settlement performance have not been measured.

## Verify without accounts or payments

Requirements: Node.js 22, npm. In a clean checkout:

```sh
npm ci --ignore-scripts
npm run typecheck
npm run i18n:check

cd backend
npm ci --ignore-scripts
npm run typecheck
npm run build
npm test
```

The backend integration tests exercise the HTTP application via Fastify injection with in-memory repositories, fake identity and sandbox-provider fixtures. The [December 26, 2026 main CI run](https://github.com/SyedTashfin/AtouPay/actions/runs/51997302743) passed **99/99 tests**, both typechecks, backend compile, localization and the documented audit thresholds. They do not establish live payment readiness. The public CI checks TypeScript, localization coverage, backend compile/test and dependency risk. No Firebase, provider, email or cloud credentials are required for these checks.

The mobile lockfile still has known high/moderate advisories that require an SDK/dependency migration. CI blocks critical mobile advisories and high/critical backend advisories; a separate scheduled/manual full high-severity audit exposes outstanding risks. Do not interpret a green build as a clean security audit or production approval.

Native launch and infrastructure setup are documented separately and require an isolated development environment. Never connect this repository's example setup to existing customer data or accounts.

## Documentation

- [Backend architecture](docs/backend-architecture.md) and [API draft](docs/backend-api-v1.md)
- [Provider readiness](docs/payment-provider-readiness.md) and [sandbox checklist](docs/payment-provider-sandbox-test-checklist.md)
- [Payment evidence storage](docs/payment-proof-storage-security.md)
- [Manual QA plan](docs/qa-manual-test-plan.md) and [historical QA report](docs/qa-test-report.md)
- [Historical development runbook](docs/development-runbook.md)
- [App previews](docs/screenshots/)

## License and contact

Source is public for review; [all rights are reserved](LICENSE). It is not an open-source distribution. For security concerns, use private vulnerability reporting if available; do not share customer information, payment records or secrets in a public issue.

[Portfolio](https://syedtashfin.com/)
