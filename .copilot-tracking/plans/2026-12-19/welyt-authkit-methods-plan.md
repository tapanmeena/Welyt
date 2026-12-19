<!-- markdownlint-disable-file -->
# RPI Plan: Welyt hosted AuthKit sign-in

## Task Metadata

* Task ID: welyt-authkit-methods
* Task slug: welyt-authkit-methods
* Plan date: 2026-12-19

## Executive Summary

* Bottom line: Delegate Welyt sign-in and signup to AuthKit's hosted page so pool settings determine password, email-code and passkey availability.
* Why this matters: The current mobile UI hardcodes password and cannot reflect pool changes.
* Planning result: Complete; implementation is in scope from the user's request and selected approach.
* Confidence and uncertainty: AuthKit live UI and SDK behavior were verified; no real account sign-in was performed.

### What You May Not Know

* Existing production and localhost web redirects are registered. Development and preview redirects need explicit registration.

## Phase Checklist

### Before

```mermaid
flowchart LR
    subgraph mobile["apps/mobile"]
        signin["Sign-in screen
        changed · P01"]
        sdk["AuthKit SDK"]
    end
    signin -->|posts passwords to| sdk
    classDef changed stroke-width:3px
    class signin changed
```

### After

```mermaid
flowchart LR
    subgraph mobile["apps/mobile"]
        signin["Sign-in screen
        opens hosted auth
        changed · P01"]
        callback["OAuth callback
        validates state
        new · P01"]
        sdk["AuthKit SDK"]
    end
    subgraph auth["AuthKit"]
        hosted["Hosted sign-in"]
    end
    signin -->|opens| hosted
    hosted -->|returns to| callback
    callback -->|exchanges code with| sdk
    classDef new stroke-dasharray: 6 4,stroke-width:2px
    classDef changed stroke-width:3px
    class signin changed
    class callback new
```

<!-- rpi:phase id=P01 -->
### [x] P01: Implement hosted authentication

Goals:
* Welyt delegates available methods and policy to AuthKit and safely completes browser-based authentication.

Dependencies:
* Existing AuthKit SDK, Expo Linking and secure storage.

Changes in the map: Sign-in screen and OAuth callback.

<!-- rpi:task id=P01-T01 -->
#### [x] P01-T01: Add hosted launch and callback

Goals:
* Open hosted AuthKit with PKCE and securely process a validated callback on native and web.

Requirements:
* `FR-001`, `FR-002`, `NFR-001`, `NFR-002`.
* State must be checked before code exchange; failures must surface; native and web redirects must be explicit.

Details:
* Keep Welyt's profile merge and existing session persistence. The callback must live outside protected groups.

References:
* [apps/mobile/src/features/auth/auth-api.ts](../../../apps/mobile/src/features/auth/auth-api.ts): SDK and profile merging.
* [apps/mobile/src/lib/secure-storage.ts](../../../apps/mobile/src/lib/secure-storage.ts): secure native and web fallback storage.
* [.copilot-tracking/research/2026-12-19/welyt-authkit-methods-research.md](../../research/2026-12-19/welyt-authkit-methods-research.md): confirmed hosted behavior.

Dependencies:
* None.

<!-- rpi:task id=P01-T02 -->
#### [x] P01-T02: Replace hardcoded mobile sign-in and test

Goals:
* The Welyt entry screens reflect the selected hosted UX and do not expose hardcoded password options.

Requirements:
* `FR-003`, `NFR-002`, `NFR-003`.
* Keep verification, recovery and authenticated password-change flows available; update directly related docs and tests.

Details:
* Register exact dev/preview callbacks while preserving existing entries. Test callback rejection and exchange with isolated fixtures.

References:
* [apps/mobile/src/app/(auth)/sign-in.tsx](../../../apps/mobile/src/app/(auth)/sign-in.tsx): current hardcoded flow.
* [apps/mobile/e2e/accounts.android.test.mjs](../../../apps/mobile/e2e/accounts.android.test.mjs): current direct-login regression fixture.

Dependencies:
* P01-T01.

## User Decisions and Requirements

### Confirmed User Direction

* Use AuthKit hosted sign-in from Welyt; preserve pool-controlled password, email-code and passkey availability.
* Work in the current Welyt worktree; no AuthKit source changes.

### Planning Decisions and Feedback

| Group | Decision or feedback item | Status | Owner | Rationale or input needed | Evidence | Planning impact |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | Hosted versus native policy UI | confirmed | user | Hosted UI already follows dynamic policy | W1, C4, C5 | P01-T01, P01-T02 |

## Planning Readiness and Next Step

| Field | Record |
| --- | --- |
| Planning execution and readiness | Complete; Ready |
| Decision participation | user-owned; selected hosted approach |
| Blockers | None |
| Latest critique | [.copilot-tracking/reviews/plans/2026-12-19/welyt-authkit-methods-plan-critique.md](../../reviews/plans/2026-12-19/welyt-authkit-methods-plan-critique.md), Pass |
| Relevant research | [.copilot-tracking/research/2026-12-19/welyt-authkit-methods-research.md](../../research/2026-12-19/welyt-authkit-methods-research.md) |
| Plan | `.copilot-tracking/plans/2026-12-19/welyt-authkit-methods-plan.md` |
| Changes-record role | `.copilot-tracking/changes/2026-12-19/welyt-authkit-methods-changes.md` is implementation evidence |
| Continuation owner | user/manual |
| Required gates or confirmations | No unresolved decision |
| Next action | Implement selected hosted flow and run focused validation |

## Goals

* Honor AuthKit's current and future sign-in method policies without hardcoded app UI.

## Scope and Non-Goals

### In Scope

* Welyt hosted launch, callback, sign-in/signup entry, tests and documentation.

### Non-Goals

* AuthKit source changes or native passkey SDK implementation.

## Functional Requirements

* FR-001: Launch hosted AuthKit with valid PKCE and the Welyt client ID.
* FR-002: Exchange an authorization code only after checking its stored state and redirect URI.
* FR-003: Expose hosted sign-in and registration, respecting pool-controlled availability.

## Non-Functional Requirements

* NFR-001: Keep verifier/state out of URLs except state and persist them securely on native.
* NFR-002: Surface cancellation, errors and unavailable sessions explicitly.
* NFR-003: Preserve authenticated routing and existing financial regression flows.

## Risks and Open Questions

| Priority | Risk | Impact | Owner | Affected tasks |
| --- | --- | --- | --- | --- |
| M | External variant callback registration | Dev/preview cannot return without it | implementation | P01-T02 |

## Dependencies

* AuthKit hosted authorization and OAuth token endpoints; existing installed SDK.

## Sources

* [.copilot-tracking/research/2026-12-19/welyt-authkit-methods-research.md](../../research/2026-12-19/welyt-authkit-methods-research.md).

## Critique Disposition

* Standard critique: Complete, Pass; no findings.

## Artifact Self-Check

* Stable task/phase IDs and requirements are present.

## Follow-Up Items

* None.

## Handoff

* Implementation may use the plan and research; changes are recorded at the named changes-record path.
