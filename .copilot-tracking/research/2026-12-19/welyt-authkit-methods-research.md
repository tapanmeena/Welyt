<!-- markdownlint-disable-file -->
# Task Research: Welyt AuthKit authentication methods

| Field | Value |
| --- | --- |
| Date | 2026-12-19 |
| Researcher / agent | rpi-research |
| Output mode | analysis |

## Executive Summary

* Bottom line: Hosted AuthKit sign-in is the supported way to expose password, email-code and passkey sign-in while respecting pool policy without an AuthKit source change.
* Why this matters: Welyt should honor AuthKit pool authentication settings instead of assuming password sign-in is available.
* Research status: Complete for implementation scope.
* Confidence and uncertainty: AuthKit source and live Welyt hosted UI confirm method controls; local dev/preview callbacks are not registered yet. No real sign-in was performed.

## What You May Not Know

The live Welyt hosted page currently shows email-code and passkey controls, hides the password field and hides account creation. The production callback is registered; the development and preview variant callbacks are not registered. The localhost web callback is registered.

## Findings

### Welyt currently hardcodes password sign-in

The Welyt sign-in and sign-up screens hardcode password fields and actions. AuthKit's installed 0.3.0 SDK exposes login, registration, email OTP and OAuth PKCE/exchange but no native passkey methods. The local AuthKit repository is newer (0.5.0), but Welyt's installed version is 0.3.0.

* Questions: Q1, Q2
* Evidence state: evidence-backed finding
* Evidence: C1, C2, C3
* Confidence and limits: Verified at local source and installed package; no account mutation performed.

### Hosted AuthKit dynamically honors pool and client controls

The hosted authorization route resolves password, passkey and email methods from app overrides or pool defaults and renders only allowed methods. AuthKit's native JSON login enforces disabled password sign-in with HTTP 403. Public configuration endpoints probed returned 404; no policy-discovery method exists in the installed SDK. The live Welyt hosted page currently shows email and passkey controls but no password or account creation link.

* Questions: Q1, Q2
* Evidence state: evidence-backed finding
* Evidence: C4, C5, W1
* Confidence and limits: AuthKit source and live hosted page agree; live user credentials were not used.

### Welyt can delegate sign-in without native dependencies

Expo Linking is already installed. Use the existing hosted authorize/PKCE helper and OAuth token exchange, persist pending verifier/state securely, and handle the callback outside protected groups. Existing production callback and localhost web callback are registered; dev/preview callbacks need registration. The selected approach does not require changes to AuthKit source or native dependencies.

* Questions: Q2, Q3
* Evidence state: evidence-backed finding
* Evidence: C1, C6, W2
* Confidence and limits: Callback registrations were probed without credentials; implementation still needs tests.

## Recommendation and Alternatives

* Recommendation or decision state: The user selected hosted AuthKit sign-in from Welyt.
* Rationale: The hosted page already resolves and displays pool/client policy and supports password, email-code and passkey methods without new native dependencies (C4, C5, W1).
* What could change this result: None for the selected design; if native forms become a requirement later, a public policy endpoint would be needed.

| Option | Benefits | Costs and risks | Evidence | Disposition |
| --- | --- | --- | --- | --- |
| Hosted AuthKit | All current hosted methods; dynamic pool policy | Browser transition and registered callbacks | C4, C5, W1, W2 | selected |
| Native methods | Existing Welyt form UX | Requires public policy endpoint and native passkey implementation | C1, C2, C4 | rejected by user choice |

## Scope and Questions

* Goal: Determine available AuthKit authentication methods and how Welyt can honor pool controls, including disabled password sign-in.
* Audience and use: Welyt developer and implementation handoff.
* In scope: Welyt mobile auth, AuthKit public contracts and policy enforcement, and compatibility.
* Out of scope: Changes to AuthKit unless evidence shows an unavoidable dependency; unrelated financial features.
* Decision and evidence criteria: Observable pool policy, supported SDK methods, mobile routes and validation surfaces.
* Requested output: Direct answer and actionable findings.

| ID | Question | Source | Status |
| --- | --- | --- | --- |
| Q1 | Which methods and pool controls does AuthKit expose? | Caller; AuthKit source | answered |
| Q2 | Which methods does Welyt currently implement and how could it honor policy? | Caller; Welyt source | answered |
| Q3 | What are the implementation and deployment constraints? | Inferred; source and workspace | answered |

## Decisions and Feedback

| Group | Decision or feedback item | Status | Owner | Rationale or input needed | Evidence | Impact of answer |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | Use existing Welyt workspace | confirmed | user | The user selected the existing worktree | Conversation | No workspace conversion |
| D2 | Use hosted AuthKit sign-in | confirmed | user | The user selected hosted rather than native screens plus AuthKit endpoint | C4, C5, W1 | Welyt can follow pool policy without AuthKit source changes |

## Risks and Open Questions

| Priority | Type | Risk, question, or research item | Impact | Smallest action or evidence needed | Owner |
| --- | --- | --- | --- | --- | --- |
| M | risk | Development/preview callbacks must be registered | Browser flow cannot return to those variants until configured | Register exact variant callbacks without changing existing redirects | downstream |
| M | risk | No physical sign-in performed | Browser and app redirect still need end-to-end validation | Run focused tests and Android integration where available | downstream |

## Planning Readiness and Next Step

| Field | Record |
| --- | --- |
| Research disposition | executed |
| Decision participation | user-owned; standalone, no parent |
| Planning Readiness | Ready; C1-C6 and W1-W2 establish a supported path |
| Research depth and helpers | One complete wider/deeper/contrarian cycle; no helpers |
| Blockers | None |
| Output mode and planning support | analysis; supports planning, not automatic handoff |
| Continuation owner | user |
| Required gates or confirmations | Initial scope confirmed |
| Next action | Implement hosted sign-in and variant callback registration |
| Primary evidence file | .copilot-tracking/research/2026-12-19/welyt-authkit-methods-research.md; date from current user context |

## Research Record

### Method and Boundaries

| Field | Record |
| --- | --- |
| Research posture and provenance | balanced; default for standalone research |
| Completion basis | Material methods, pool controls and mobile gaps evidence-backed |
| Explicit limits or deadline | None |
| Codebase and external scope | Welyt primary workspace and adjacent AuthKit repository; no external browsing required initially |
| Initial candidate areas | AuthKit shared contracts, auth routes/services, SDK; Welyt auth screens and API wrapper |
| Evidence root | .copilot-tracking/research in Welyt repository root |
| Constraints and excluded sources | Read-only source inspection; no secrets or unrelated production data |
| Prior knowledge | Previous conversation established Welyt AuthKit migration; not assumed current for method coverage |

### Extensions and Participation

#### Extension Registry

| Kind | Candidate | Provenance and scoped contract | Selected or skipped reason |
| --- | --- | --- | --- |
| instruction | copilot-tracking-location | matching tracking root | selected |
| instruction | copilot-tracking | matching research path | selected |
| instruction | markdown / writing-style | Markdown artifact | selected |

#### Direction and Participation Log

| Checkpoint or change | Question, direction, or rationale | Answer or no-interaction reason | Result and revalidation effect |
| --- | --- | --- | --- |
| intake | Workspace setup | User selected existing Welyt worktree | Proceed in repository root |
| direction | Native versus hosted methods | User selected hosted AuthKit from Welyt | Honor policy through hosted UI without AuthKit source changes |

### Research Cycle Log

#### Cycle 1

* Active posture, controls, and limits: balanced; Welyt and adjacent AuthKit sources.

##### Wave 1: Wider

* Focus and questions: Authentication contracts, service and mobile routes.
* Evidence: Inspected Welyt auth screens and SDK plus AuthKit shared, route and hosted UI source.
* Reflection: The current mobile UX hardcodes passwords while AuthKit supports email OTP and passkeys.

##### Wave 2: Deeper

* Focus and questions: Public policy and OAuth callback contract.
* Evidence: Source shows policy resolution and OAuth exchange; local SDK exposes PKCE and exchange.
* Reflection: Hosted authorization can provide dynamic policy; public config endpoint does not exist.

##### Wave 3: Contrarian

* Focus and questions: Test live Welyt methods and callback registration; consider native alternatives.
* Evidence: W1 shows email and passkey controls and no password or signup. W2 shows only production and localhost web callbacks registered, not development/preview.
* Reflection: User selected hosted UX; no native policy endpoint or native passkey dependency needed.

#### Synthesis and Re-entry

All three waves completed. The selected option is supported; the only remaining work is implementation and validation, not further research.

### Evidence Log

| ID | Source | Evidence |
| --- | --- | --- |
| C1 | apps/mobile/src/app/(auth)/sign-in.tsx and sign-up.tsx | Both hardcode password fields and submission. |
| C2 | apps/mobile/package.json and installed @tapanmeena/authkit-client 0.3.0 | SDK installed at 0.3.0; public method list includes OTP, PKCE and OAuth exchange but no passkey methods. |
| C3 | apps/mobile/src/features/auth/auth-api.ts | Uses direct login/register and SDK token bridge; no hosted exchange wrapper currently. |
| C4 | ../AuthKit/apps/api/src/modules/auth/auth.service.ts, resolveSignInMethods and authenticateUserWithPassword | Pool/client overrides for password, email and passkey; password login checks effective policy and returns SIGN_IN_METHOD_DISABLED. |
| C5 | ../AuthKit/apps/api/src/modules/oauth/oauth.routes.ts and hosted-ui.ts | Hosted authorize route resolves policy; hosted UI renders password/email/passkey and signup conditionally. |
| C6 | apps/mobile/app.config.ts and apps/mobile/package.json | Expo Linking already present; native variant schemes welyt-dev, welyt-preview and welyt. |
| W1 | https://auth.tapanmeena.com/oauth/authorize (retrieved 2026-12-19) | The Welyt client hosted page returned 200, displayed email-code and passkey controls, and omitted password and Create an account. |
| W2 | https://auth.tapanmeena.com/oauth/authorize (retrieved 2026-12-19) | Existing welyt://auth/callback and http://localhost:8081/auth/callback returned 200; welyt-dev://auth/callback and welyt-preview://auth/callback returned 400. |

### Artifact Self-Check

Primary artifact exists in Welyt tracking root. All findings carry stable IDs, and the user decision is recorded.
