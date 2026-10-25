# ATouPay — UI audit

Reviewed 2026-10-24 against the shipped screenshots in `docs/screenshots/` and the screens in `app/`.
Verdict up front: **yes, it reads as generated rather than designed** — but not because the colour or spacing is chaotic. The tokens are disciplined. It reads that way because the *same template* is applied to every screen, and because debug/demo artefacts sit inside the product copy.

---

## 1. What is actually good

Worth keeping, so a redesign doesn't throw it away:

- Single tokenised palette (`src/theme/colors.ts`) — only two stray hex values in the whole `app/` tree.
- Amount typography is genuinely strong; `150 000 MRU` is the clearest thing on screen.
- Sensible component inventory (23 components, not 80).
- Accessibility groundwork exists: labels, roles, RTL handling, `hitSlop`.
- The money path is honest: simulated state is stated plainly.

## 2. Why it reads "vibe-coded"

### 2.1 One template repeated on 25 screens
`ScreenHeader` is used 25 times and always renders the same anatomy: dark-green filled block, oversized white title, a one-line explanation of the screen, a badge, an accessory button. On the tenant home that block is `#0F5132` at ~180px tall — the heaviest visual mass on a screen whose actual job is "here is what you owe".

Consequence: the header wins the eye, the amount comes second, and the primary action comes third. On the agency dashboard it's worse — the same block carries a red "Sortir" pill, so **logout is one of the two most prominent controls in the app**.

### 2.2 The badge leak
`BuildVariantBadge` renders inside `ScreenHeader` on all 25 screens and prints the literal string **"Preview"** in English, in an otherwise French UI. It appears in the README screenshots and in the client demo. It is the single strongest "this was generated" tell: real products don't put build metadata in the app chrome.

### 2.3 Demo language in product copy
`simulé` appears 20 times across `app/*.tsx`, including the pay screen's subtitle ("Sélectionnez un moyen de paiement simulé pour finaliser la démonstration") and the disabled CTA context. A tenant opening a rent app is told it's a demonstration. That is a `PAYMENT_LIVE_MODE=false` fact for operators, not a sentence for the person paying rent.

### 2.4 Card stacking instead of hierarchy
Every screen is a vertical stack of the same pillowy card: hero card → summary card → action card(s) → metric card(s). Radii are used at 28, 22, 18, 14 and 999 simultaneously (33× `lg`, 30× `pill`, 19× `xl`, 13× `md`). Because everything is a card, nothing is emphasised; because every card is an action, the chevron stops meaning anything.

### 2.5 Decorative colour used as semantics
Green bar on a metric, orange bar on another, mint icon circles, pale blue banner. None of it maps to a rule a user can learn. Meanwhile real states are ambiguous in words: **"En attente"** — waiting for what? Payment, confirmation, or the owner?

### 2.6 Duplicated navigation
Home screen "Mon compte" card + bottom tab "Compte". Agency dashboard shortcuts ("Voir les comptes", "Aider les clients") duplicate the bottom tabs ("Propriétaires", "Support"). The home screen is acting as a launcher for things the nav already does.

### 2.7 Real layout bugs, visible in the shipped screenshots
- Fixed footer covers the content: the "Propriété" row in `tenant-pay-rent.png` is clipped by the sticky action bar.
- Faint clipped text above the bottom nav on `tenant-home.png` — missing bottom safe-area inset on the scroll view.
- Property value wraps to two ragged right-aligned lines inside a two-column label row.

### 2.8 Copy that explains the design instead of doing the job
- "Trois actions : payer, voir la quittance, gérer le compte" — that's a spec written into the hero, then repeated by the three cards below it.
- "Voir ma quittance" / "Ouvrir la dernière quittance" — same information twice.
- "Mai 2026" vs "5 mai 2026" — inconsistent capitalisation.
- Missing French typography: `Trois actions:` instead of `Trois actions :`, `150 000` should use a non-breaking space.
- `AtouPay` vs `ATouPay` in the same screen.

## 3. The measurement that matters

On the tenant home, in reading order: header block (~180px), rent card (~200px), then three action cards (~250px). The task the app exists for — pay rent — is one of five equal-ish blocks, and its CTA is not the first thing the thumb reaches.

A professional rent app puts **amount + due date + status + one action** in the first ~380px and everything else below the fold.

## 4. Direction

Not a rebrand. Three rules and a token tightening.

**Rule 1 — one primary action per screen.**
Exactly one filled button. Secondary actions become 56px rows with a hairline divider, no shadow, no card, no coloured icon circle.

**Rule 2 — the data is the hero, not the header.**
Replace `ScreenHeader`'s filled block with a compact app bar (title 19/650, optional subtitle 13, one accessory). Keep the brand colour for the action and the active state only.

**Rule 3 — statuses are sentences.**
"En attente" → "À régler avant le 5 mai". "En attente" (provider) → "Paiement en cours de vérification". If a payment button is disabled, the sentence says why.

Token changes:

| Token | Now | Proposed |
|---|---|---|
| Radius | 8/12/14/18/22/28/999 | `sm: 12` (controls), `none: 0` (blocks) |
| Type weights | 800 everywhere (display, heading, subheading, label) | 650 display, 600 subheading, 550 body, 500 caption |
| Type sizes | 34/25/19/15/13/12 | 40/22/16/14/13/12 (wider jumps, fewer steps) |
| Colours | 6 greens + blue + amber + red + 2 role palettes | brand, ink, ink-2, ink-3, line, canvas, plus semantic amber/green/red only |
| Shadows | `shadows.ts` on cards | none on blocks, one soft shadow on sheets/dialogs only |

Copy rules:
- No build metadata in the chrome (`BuildVariantBadge` → dev-only overlay, or a 24px strip that says "Démo" once).
- No "simulé" inside the tenant flow; the simulation banner stays, one line, dismissible, above the fold of the pay screen only.
- Currency as a smaller inline label, not part of the headline string.
- French typography pass: non-breaking space before `:` and inside `150 000`, consistent month casing, one spelling of ATouPay.

## 5. Screen order to fix

1. **Tenant home** — highest traffic, sets the visual language. See the mock in `.hermes-artifacts/tenant-home-redesign.html`.
2. **Pay rent** — fix the clipped footer, move the method selector above the CTA, one-line demo notice, explain the disabled state.
3. **Receipt** — it is the artefact a tenant keeps and shows to a landlord; it should look like a document, not a card.
4. **Owner dashboard** — same treatment as tenant home, plus real units/payments summaries instead of action cards.
5. **Agency dashboard** — move logout to settings, replace launcher cards with a work queue (pending invites, proofs to review, support open), compact metrics.
6. **Auth / role picker** — commercial front door; currently two stacked cards plus a help link.

## 6. Cost and risk

Most of this is presentational: `src/theme/*`, `ScreenHeader`, `PrimaryButton`, `StatusPill`, `SummaryCard`, `InfoRow`, and per-screen layout. No backend or payment logic changes. The risky parts are (a) 25 screens touched, (b) French copy edits that must stay in the i18n map, (c) the RTL path for Arabic must be re-checked after layout changes.

Recommended sequence: tokens + shared components first (one commit, everything shifts), then screen by screen starting with the tenant money path, verifying each on the simulator before moving on.
