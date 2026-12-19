---
title: Welyt
description: Develop and build the Welyt mobile app and API in a pnpm workspace.
---

Welyt is a pnpm workspace monorepo for a personal finance application, containing shared Zod
contracts (`packages/shared`), an Expo / React Native / TypeScript client (`apps/mobile`), and a
Fastify / Drizzle ORM / SQLite API (`apps/api`).

`apps/api` provides SQLite persistence via Drizzle ORM, `GET /health`, AuthKit Ed25519 JWKS bearer
token verification (`@tapanmeena/authkit-verify`), automatic local user linking/provisioning, and
profile preferences (`GET/PATCH /auth/me`). `apps/mobile` integrates with AuthKit
(`https://auth.tapanmeena.com`, pool `one-auth`, client `welyt-mobile`) via
`@tapanmeena/authkit-client`, wiring Expo Router protected route groups, SecureStore session
persistence, single-flight token refresh, React Query, Zustand, and React Hook Form auth screens.
Sign-in and registration open the hosted One Auth page with PKCE. The hosted page follows the
`one-auth` pool and Welyt client settings for password, email-code and passkey sign-in; Welyt does
not hardcode those options. Verification and password recovery remain available in the mobile app.
Verified users can manage accounts and balance snapshots in Accounts & Cash, track income receipts,
and save monthly plans. Docker Compose runs the API with persistent SQLite storage behind an
existing host Cloudflare Tunnel.

## Project layout

```text
.
├── .github/
│   └── copilot-instructions.md # Repository guidance
├── packages/
│   └── shared/                 # @welyt/shared Zod 4 auth and account contracts
├── apps/
│   ├── api/                    # Fastify + Drizzle + SQLite API
│   │   ├── drizzle/            # Generated SQLite SQL migrations
│   │   ├── src/
│   │   │   ├── __tests__/      # Fastify inject + in-memory SQLite integration tests
│   │   │   ├── config/         # Environment validation
│   │   │   ├── db/             # Drizzle schema, client, and migration runner
│   │   │   ├── lib/            # Daily job runner, financial value helpers, and errors
│   │   │   ├── modules/auth/   # Profile service and routes (GET/PATCH /auth/me)
│   │   │   ├── plugins/        # AuthKit JWKS bearer and verified-email route guards
│   │   │   ├── app.ts          # Fastify app builder, plugins, and routes
│   │   │   └── server.ts       # HTTP server entry point
│   │   ├── Dockerfile          # Multi-stage production API image
│   │   ├── .env.example        # API environment template
│   │   ├── drizzle.config.ts   # Drizzle Kit configuration
│   │   ├── eslint.config.js    # API ESLint flat config
│   │   ├── package.json        # API dependencies and scripts
│   │   └── tsconfig.json       # API TypeScript config
│   └── mobile/                 # Expo (Android, iOS, web) client
│       ├── assets/             # Source logo and raster branding assets
│       ├── src/
│       │   ├── app/
│       │   │   ├── (app)/      # Verified tabs, account detail, and password change
│       │   │   ├── (auth)/     # Sign-in, sign-up, verify-email, forgot/reset-password routes
│       │   │   └── _layout.tsx # Gesture root, QueryClientProvider, splash hydration, guards
│       │   ├── components/auth/# Reusable auth form and shell components
│       │   ├── features/accounts/ # Accounts API integration, account and balance forms
│       │   ├── features/auth/  # Auth API client methods, Zustand store, React Query hooks
│       │   ├── lib/            # Fetch client with 401 refresh queue, SecureStore adapter
│       │   └── theme/          # Brand color palette
│       ├── .env.example        # Mobile environment template
│       ├── app.config.ts       # Variant identities, plugins, permissions, updates
│       ├── eas.json            # Development, preview APK, and production AAB profiles
│       ├── eslint.config.js    # Expo flat config and Prettier compatibility
│       ├── package.json        # Mobile dependencies and scripts
│       └── tsconfig.json       # Mobile TypeScript config
├── .dockerignore               # Allowlisted backend-only Docker build context
├── .env.example                # Production Docker Compose environment template
├── compose.yaml                # API and persistent SQLite volume
├── model.md                    # Financial and authentication data-model notes
├── package.json                # Workspace root scripts
├── pnpm-lock.yaml              # Single workspace lockfile
├── pnpm-workspace.yaml         # Workspace packages, hoisted linker, and build approvals
├── tsconfig.base.json          # Shared strict TypeScript compiler options
└── local/                      # Git-ignored local references; not application source
```

Expo Router loads through `expo-router/entry` inside `apps/mobile` and uses file-based routes under
`apps/mobile/src/app/`. The `@/*` import alias in `apps/mobile` maps to `apps/mobile/src/*`. Shared
validation schemas and DTOs live in `@welyt/shared` (`packages/shared`).

## Getting started

Install Node.js and pnpm compatible with the workspace packages, then install the locked
dependencies from the repository root:

```bash
pnpm install --frozen-lockfile
```

### Run the mobile app (development client)

```bash
pnpm run mobile
```

This starts Metro with `--dev-client` in `apps/mobile`. Open an installed Welyt Dev development client
and connect it to Metro. A compatible development client must be built and installed first;
`pnpm run mobile` does not create a native binary.

For ordinary screen, style, navigation, and JavaScript changes, keep using Metro and the existing
client. Hosted sign-in uses `expo-crypto` for secure native PKCE, so rebuild and install the
development, preview, or production client when upgrading from an older binary. The mobile runtime
version is `0.1.2`.

The AuthKit `welyt-mobile` client must allow `welyt-dev://auth/callback`,
`welyt-preview://auth/callback`, `welyt://auth/callback`, and the exact web origin callback
(`http://localhost:8081/auth/callback` for local web). The browser returns to Welyt after sign-in;
it does not replace the Welyt API's bearer-token verification.

### Run mobile for web

```bash
pnpm run mobile:web
```

This starts Expo's web development server for `apps/mobile`. Native-only features will need
platform-specific handling when implemented.

### Run the API server

Copy `apps/api/.env.example` to `apps/api/.env` if you want custom settings, then start the server:

```bash
pnpm run api
```

This builds `@welyt/shared`, runs pending Drizzle SQLite migrations against `DATABASE_URL`
(defaulting to `apps/api/data/welyt.db`), and starts the Fastify server in watch mode on
`http://localhost:3000` (configurable with `HOST` and `PORT`). By default, bearer tokens are
verified against AuthKit (`AUTHKIT_ISSUER_URL=https://auth.tapanmeena.com`,
`AUTHKIT_POOL_SLUG=one-auth`).

Open the [Welyt landing page](http://localhost:3000/) in a browser and follow **Service status** to
[Service Pulse](http://localhost:3000/health). This check confirms that the API answers HTTP
requests; it does not check the database or other services. Monitoring clients still get
`{"status":"ok"}` from `GET /health` without an `Accept` header or with `Accept: application/json`.
Use [`/health?format=json`](http://localhost:3000/health?format=json) to view that response in a
browser.

In `development` mode (`API_DOCS_ENABLED=true` by default), the server exposes interactive Swagger
UI documentation at `http://localhost:3000/docs` and the raw OpenAPI 3.0 specification at
`http://localhost:3000/docs/json`. Obtain an AuthKit access token, paste it into **Authorize**, and
execute requests directly from your browser. Interactive docs are disabled by default outside
`development` unless `API_DOCS_ENABLED=true` is set explicitly.

### Run the API on a Raspberry Pi with Docker

Use a 64-bit Raspberry Pi OS or Ubuntu installation with
[Docker Engine and the Compose plugin](https://docs.docker.com/engine/install/debian/).
Enable Docker at boot. Run the following commands from the repository root.

The [API Dockerfile](./apps/api/Dockerfile) builds on Node.js 24 Debian slim and installs native
SQLite dependencies for the target architecture. The final image runs compiled JavaScript as
the non-root `node` user, with production dependencies, shared contracts, and migrations.
You do not need Node.js or pnpm installed on the host.

The [Compose stack](./compose.yaml) pulls the published Linux ARM64 image
`ghcr.io/tapanmeena/welyt-api:latest` and runs one API container. Port 3000 is published only on
the Pi's `127.0.0.1` interface for an existing cloudflared connector running directly on the host,
not in another container. Only `/data` and temporary storage are writable in the API container.
The [Docker build allowlist](./.dockerignore) excludes mobile code, `local/`, environment files,
databases, and host dependencies.

#### Configure the deployment and tunnel

```bash
cp .env.example .env
chmod 600 .env
```

Edit the root `.env`, not `apps/api/.env`, and configure if needed:

- `AUTHKIT_ISSUER_URL` (defaults to `https://auth.tapanmeena.com`)
- `AUTHKIT_POOL_SLUG` (defaults to `one-auth`)
- `APP_SCHEME` to `welyt`, `welyt-preview`, or `welyt-dev`, matching the installed app

Leave `CORS_ORIGINS` empty for native-only use; for web, list exact frontend origins separated by
commas. Single-quote environment values containing `$`. Compose lists every supported API
environment variable, including AuthKit issuer/pool settings and optional API documentation, with
production defaults.

Use your existing host cloudflared connector. In the
[Cloudflare dashboard](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/),
set the published application route to a hostname such as `welyt-api.example.com` and the
HTTP service URL `http://127.0.0.1:3000`. The API listens on `0.0.0.0` inside its container,
but Docker publishes it only on the Pi's loopback interface, not its LAN interface.
The stack does not start a tunnel or need a tunnel token. No router port-forwarding or
additional reverse proxy is required.

> [!IMPORTANT]
> Keep `.env`, database backups, and tunnel credentials private. They are not image contents.
> Leave Cloudflare caching disabled for authenticated responses. An interactive Cloudflare Access
> login also requires explicit mobile-client integration; the API already uses bearer authentication.

Compose uses the subnet `172.30.250.0/29` with gateway `172.30.250.1`. Connections from the
host connector reach the API through that gateway, so the API trusts forwarding headers only
from that address, preserving per-client rate limits. If this subnet overlaps another network,
change the subnet, its `gateway`, and the API's `TRUST_PROXY` together. Outside Compose,
`TRUST_PROXY` defaults to disabled and accepts only comma-separated IP addresses or CIDRs.

#### Pull, start, and verify

```bash
docker compose config --quiet
docker compose pull api
docker compose up -d --wait
docker compose ps
docker compose logs --tail=100 api
curl --fail http://127.0.0.1:3000/health
curl --fail https://welyt-api.example.com/health
```

Replace the example hostname with your own. The health endpoint should return `{"status":"ok"}`.
Docker restarts the API after a crash or host reboot; manage the existing host tunnel separately.
Keep one API instance because it owns SQLite and scheduled jobs. Health checks report failures
but do not themselves restart an unhealthy process.

If an older version of this stack ran a cloudflared container, remove that retired container
in Portainer without stopping your host connector.

To build a local image instead, use
`docker buildx build --platform linux/arm64 --load -f apps/api/Dockerfile -t welyt-api:local .`
and set `image: welyt-api:local` with `pull_policy: never` in Compose. Transfer/load that image
on the Pi if built elsewhere. Never copy host `node_modules`.

Set `EXPO_PUBLIC_API_URL=https://welyt-api.example.com` in the matching mobile/EAS environment,
then publish a compatible JavaScript update or build. No native rebuild is required solely for
the API URL change.

#### Publish images on GitHub and deploy with Portainer

The [Publish API image workflow](./.github/workflows/api-image.yml) builds on a native GitHub-hosted
ARM64 runner and publishes to GitHub Container Registry (GHCR). It runs for backend-related
pushes to the repository's default branch, or manually from **Actions > Publish API image >
Run workflow** with that branch selected. It does not publish feature branches.

Commit and push the workflow and Docker build inputs to the repository's default branch.
The workflow derives its image name from the repository, so no GitHub username or repository
name needs to be hardcoded in the workflow:

```text
ghcr.io/owner/repository-api:latest
ghcr.io/owner/repository-api:sha-FULL_COMMIT_SHA
```

For example, `owner/Welyt` publishes `ghcr.io/owner/welyt-api`. Image names are lowercased
automatically. The workflow uses the built-in `GITHUB_TOKEN` with package-write permission;
no publishing PAT or application credentials are needed in GitHub Actions. Keep runtime `.env`
settings on the Pi or in Portainer, not in the repository or image. Your existing host
connector manages its own tunnel credentials.

The published Welyt image permits anonymous pulls, so registry credentials are not required.
New GHCR packages default to private. For a private package, add a `ghcr.io` registry in Portainer
using your GitHub username and a personal access token (classic) with `read:packages` and access to the package.
Authorize that token for SSO if your organization requires it. Public images can be pulled
without authentication. See [GHCR authentication](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry).

In Portainer, select the Pi's Docker Standalone environment and create or update the `welyt`
stack from [compose.yaml](./compose.yaml). It already pulls the published image:

```yaml
image: ghcr.io/tapanmeena/welyt-api:latest
pull_policy: always
```

For a fork or another registry, change `image` to match your published image. Keep the
environment variables, `api-data` volume, and network unchanged. Select your GHCR registry
for the stack when using a private image. Set the required environment variables in Portainer
before deploying, and point the existing host tunnel to `http://127.0.0.1:3000`.
The Pi only pulls and runs the image; no source checkout, image archive transfer, Node.js, or
pnpm installation is needed there.

After another image is published, use Portainer's update/redeploy action with image re-pulling
enabled. Publishing an image does not automatically restart the Pi's containers.
Use a `sha-...` tag or image digest when you want to pin a specific version, and back up SQLite
before upgrading. Preserve the existing stack name and data volume.

GHCR container image storage and bandwidth are
[currently free, including private images](https://docs.github.com/en/billing/concepts/product-billing/github-packages).
[Standard public-repository Actions runners are free](https://docs.github.com/en/billing/concepts/product-billing/github-actions);
private-repository builds use the owner's included compute allowance and can incur charges
after it is exhausted. Check the owning account's usage and paid-usage controls before enabling
automatic builds if you need a strict zero-cost limit. The workflow limits builds to backend
inputs, reuses one ARM64 build-cache scope, cancels superseded builds, and disables build-record
artifact uploads.

#### Preserve data and apply upgrades

SQLite lives at `/data/welyt.db` in the named `api-data` volume. Container replacement and
`docker compose down` preserve it. Migrations run automatically when the API starts.
Stopping a container sends `SIGTERM`; the API closes its server, jobs, and database before exiting.

Create a consistent SQLite backup while the API is running, then copy it off the Pi:

```bash
docker compose exec -T api node --input-type=module -e 'import Database from "better-sqlite3"; const db = new Database(process.env.DATABASE_URL); await db.backup("/data/welyt-backup.db"); db.close();'
docker compose cp api:/data/welyt-backup.db ./welyt-backup.db
docker compose exec -T api rm /data/welyt-backup.db
```

Store backups encrypted outside the Pi and test restoring them. Do not copy only a live `.db`
file: the database uses WAL and may have uncheckpointed changes.

Back up before deploying a new revision, then pull the image and recreate the container:

```bash
docker compose pull api
docker compose up -d --wait
```

Manage cloudflared updates separately on the host. Database migrations can make an older
application image incompatible, so retain a matching backup before rolling back.

> [!WARNING]
> Do not run `docker compose down -v`: it deletes the database volume.
> Keep the same Compose project name when upgrading so the existing volume is reused.

### Daily exchange rates

The running API fetches [Frankfurter v2](https://frankfurter.dev/) reference rates on startup and
daily at 22:00 India time. No API key is required. The job converts the provider's quotes to INR
per unit of foreign currency and stores the original publication dates. It sends no account or
user data to the provider.

The launch catalog contains INR, USD, EUR, GBP, AED, CAD, AUD, SGD, JPY, and CHF. If today's
quote has not been published, valuation can use a prior quote up to seven calendar days old.
Missing or older rates leave the INR total incomplete. The job does not backfill history.

To preview a historical import into the configured API database, pass both dates:

```bash
pnpm run api:fx:backfill --from 2020-04-01 --to 2026-11-17 --dry-run
```

The database must already have the API migrations. Both dates are inclusive. Use the last
completed day in India as the end date, then remove `--dry-run` to save the available rates.
The importer preserves existing rates and manual overrides, and reports days Frankfurter did
not return. If it stops, rerun the range to fill remaining gaps without duplicating rows.

Set `FX_AUTO_REFRESH=false` in `apps/api/.env` to disable the job without removing saved rates.
If several API processes share the database, enable the job on only one of them.

### Navigate the app

Sign in with a verified email to see **Home**, **Accounts**, **Plan**, and **More**.
**Plan** opens Monthly Plan and links to Income History. **More** contains your profile,
financial preferences, password change, and sign-out controls. Account details and open
editors hide the tab bar.

### Use Accounts & Cash

Open **Accounts** and choose a currency when creating an account. Open the account to record
a dated balance in that currency, review its history, or correct a snapshot. Corrections retain
the original balance in history, and archived accounts are read-only.

The Home cash summary values included active accounts in INR. It shows the report date,
the dates of exchange rates used, and a subtotal when some accounts cannot be valued.

### Track actual income

Open **Plan** and select **Income History** to record or correct receipts and review April-to-March
history. Receipts stay in their original currency. The report uses the latest stored FX rate
on or before each receipt date and labels missing or stale rates as incomplete. Recording income
does not change account balances. If the receipt migration is pending, run `pnpm run api:db:migrate`.

### Plan a month

Open **Plan** in the bottom navigation. Enter expected net income and fixed, flexible,
or saving allocations in INR. A shortfall is shown before saving but does not block the save.
Each save creates a revision you can revisit.

Routine successes use a brief in-app snackbar. Swipe it left or right to dismiss it early.
Warnings such as a shortfall stay on the screen after the snackbar disappears.

Use **Copy Previous Month** to prefill a blank month's draft, or enable **Month-start auto-copy**
to save a copy automatically at the next India-local month boundary. Auto-copy never replaces
a saved plan. Neither copy option moves money or changes actual receipts and account balances.
Apply pending planner migrations with `pnpm run api:db:migrate`.

### Create or refresh a native mobile client

`apps/mobile` does not currently contain generated `android/` or `ios/` directories. Generate them
when needed through Expo prebuild:

```bash
pnpm run mobile:prebuild
```

With the appropriate Android SDK or Xcode environment configured, build and run locally using:

```bash
pnpm run mobile:android
# or
pnpm run mobile:ios
```

Native dependencies, config plugins, permissions, entitlements, app identifiers, launcher icons,
and native splash changes require a new client. Install Expo-compatible native dependencies inside
`apps/mobile` (`cd apps/mobile && pnpm exec expo install <package>`), and synchronize generated
native projects through prebuild when changing native configuration.

## Commands

Run workspace commands from the repository root:

| Purpose                                       | Command                                                |
| --------------------------------------------- | ------------------------------------------------------ |
| Install locked dependencies                   | `pnpm install --frozen-lockfile`                       |
| Build shared contracts package                | `pnpm run shared:build`                                |
| Start Metro for the mobile development client | `pnpm run mobile`                                      |
| Start mobile web development                  | `pnpm run mobile:web`                                  |
| Start API server in watch mode                | `pnpm run api`                                         |
| Build / start compiled API                    | `pnpm run api:build` / `pnpm run api:start`            |
| Generate / apply API Drizzle migrations       | `pnpm run api:db:generate` / `pnpm run api:db:migrate` |
| Run API integration test suite                | `pnpm test`                                            |
| Run Android hardware regression tests         | `pnpm run mobile:test:android`                         |
| Test hosted authentication callback handling  | `pnpm run mobile:test:auth`                            |
| Test mobile variant and update configuration  | `pnpm --filter welyt-mobile run test:config`           |
| Type-check all workspaces                     | `pnpm run typecheck`                                   |
| Lint / auto-fix all workspaces                | `pnpm run lint` / `pnpm run lint:fix`                  |
| Check / apply formatting                      | `pnpm run format:check` / `pnpm run format`            |
| Check Expo dependency compatibility           | `pnpm run check:dependencies`                          |
| Run format, type, lint, and dependency checks | `pnpm run check`                                       |
| Additional Expo diagnostics (run in mobile)   | `cd apps/mobile && pnpm dlx expo-doctor`               |
| Export Android and iOS JS bundles             | `pnpm run mobile:export:check`                         |
| Create Android production AAB                 | `pnpm run mobile:build:android:production`             |
| Create Android preview APK                    | `pnpm run mobile:build:android:preview`                |
| Publish Expo updates (specify channel/env)    | `pnpm run mobile:update`                               |
| Generate native projects                      | `pnpm run mobile:prebuild`                             |
| Build and run locally on Android / iOS        | `pnpm run mobile:android` / `pnpm run mobile:ios`      |

`pnpm test` runs the API integration tests (`node --test`) against isolated `:memory:` SQLite
databases. `mobile:export:check` writes JavaScript bundles to `apps/mobile/dist/`; it does not
compile a native client or verify runtime behavior.

### Android hardware regression tests

Connect an unlocked Android phone over USB, authorize it in `adb devices -l`, and install the
Welyt development client. Run `pnpm run mobile:test:android` from the repository root. Set
`ANDROID_SERIAL` if more than one USB device is attached. No existing Metro or API server is
required.

The suite drives the phone and cold-restarts Welyt, so keep the phone unlocked and leave it alone
while the cases run. It uses a disposable API database, fixed FX fixtures, and separate
development-only sign-in keys. The regular Welyt session and local API database are not used.
The cases cover verified sign-in, INR valuation with an FX date, incomplete totals, correction
history, and session recovery after a restart. They also cover receipt correction, income history,
and saving or copying a monthly plan without changing receipts or cash.

## App identity and EAS

[apps/mobile/app.config.ts](./apps/mobile/app.config.ts) is the source of truth for native configuration. The
package scripts below run from the repository root and invoke EAS inside the mobile workspace.
Run direct EAS CLI commands from `apps/mobile/`.

| Setting                     | Current value                          |
| --------------------------- | -------------------------------------- |
| Production display name     | `Welyt`                                |
| Expo slug                   | `Welyt-mobile`                         |
| App version                 | `0.1.1`                                |
| Production Android package  | `com.tapanmeena.welyt`                 |
| Production iOS bundle ID    | `com.tapanmeena.welyt`                 |
| Production URI scheme       | `welyt`                                |
| EAS project ID              | `38ca27d6-eb6f-4d3f-8f9f-c3bb59e370dc` |
| Expo Updates runtime policy | `appVersion`                           |

`APP_VARIANT` selects the native identity. Local Expo commands default to `development`; EAS build
profiles set the variable explicitly. Unknown values fail configuration instead of selecting
another app.

| Variant       | Display name    | Android package and iOS bundle ID | URI scheme      |
| ------------- | --------------- | --------------------------------- | --------------- |
| `development` | `Welyt Dev`     | `com.tapanmeena.welyt.dev`        | `welyt-dev`     |
| `preview`     | `Welyt Preview` | `com.tapanmeena.welyt.preview`    | `welyt-preview` |
| `production`  | `Welyt`         | `com.tapanmeena.welyt`            | `welyt`         |

These variants can coexist on one device. The iOS simulator profile inherits the development
identity. Only development registers Expo's generated development-client scheme, so Metro links
do not open preview or production. Configure each API's `APP_SCHEME` to match its variant.

Rebuild and reinstall the native clients after this migration. The Expo version is now `0.1.1`,
which also changes the `appVersion` update runtime so new bundles do not target older clients.
Development and preview use new application IDs and do not inherit the old installation's local
session or data. Production keeps its existing identifier.

Expo Updates is installed and configured with this project's update URL. EAS uses remote app-version
sourcing. The [EAS configuration](./apps/mobile/eas.json) defines these build profiles:

| Profile                 | Configuration                                  | Update channel          |
| ----------------------- | ---------------------------------------------- | ----------------------- |
| `development`           | Development client; Android APK                | `development`           |
| `development-simulator` | Extends development; targets the iOS simulator | `development-simulator` |
| `preview`               | Standalone Android APK; no development client  | `preview`               |
| `production`            | Store-distributed Android App Bundle (AAB)     | `production`            |

EAS configuration does not establish that a binary has been built, credentials are available, or
an update has been published.

### Build Android releases and publish updates

The `preview` and `production` profiles use their matching EAS environments and run without Metro.
Set `EXPO_PUBLIC_API_URL` in each environment to an API URL reachable from the device, not
`localhost`. This value is bundled into the app and must not contain secrets. The scripts require
EAS CLI (`eas`) on your PATH and an Expo login.

Before any remote build, inspect the upload archive to ensure it excludes private local material.
Then choose the production AAB or preview APK command from the repository root:

```bash
pnpm run mobile:build:android:production
pnpm run mobile:build:android:preview
```

The `eas-build-post-install` hook compiles `@welyt/shared` on the build worker before the release
bundle is generated. Install the preview APK on an Android device or emulator; distribute the
production AAB through Google Play.

To publish JavaScript and asset updates to preview, run from the repository root:

```bash
pnpm run mobile:update --channel preview --environment preview --platform android --message "Describe the update"
```

The update script builds shared contracts first, sets `APP_VARIANT` from `--environment`, and
forwards flags to `eas update`. The environment must be `development`, `preview`, or `production`.
To target production, use `--channel production --environment production` instead. Keep any
`APP_VARIANT` variable configured in EAS aligned with that environment.

Use the same EAS environment for builds and updates so their bundled configuration matches.
The profile's `channel` controls which update stream the app receives; change it for future builds
and use the matching `--channel` when publishing. Update URL and runtime settings remain configurable
in [apps/mobile/app.config.ts](./apps/mobile/app.config.ts).

Updates must match the installed app's runtime. With the `appVersion` policy, bump the config's `version`
and build a new binary whenever native dependencies or native configuration change. Compatible updates
are checked on app launch and normally applied on a subsequent launch; force close and reopen the
app twice to test a published update.

### Prepared native capabilities

Config plugins cover routing, the development client, date selection, fonts, splash/status behavior,
secure storage, local authentication, sharing, and notifications. Android app-data backup is disabled.
Biometric permissions and Face ID usage descriptions are configured, but the current screen does not
invoke these APIs or request runtime permissions.

The notifications plugin enables remote-notification configuration in development mode and disables
background remote notifications. Actual remote push delivery still requires platform credentials
and signing/capability setup; no Android Firebase configuration file is referenced in
[apps/mobile/app.config.ts](./apps/mobile/app.config.ts).

## Installed libraries

`apps/mobile` currently specifies Expo SDK 58, React 19.3, React Native 0.88, and TypeScript 6, and
`apps/api` uses Fastify 5 on Node.js with TypeScript 6. See [apps/mobile/package.json](./apps/mobile/package.json),
[apps/api/package.json](./apps/api/package.json), and [pnpm-lock.yaml](./pnpm-lock.yaml) for
exact dependency selections.

| Area                   | Libraries                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------ |
| API server & security  | Fastify, `@fastify/cors`, `@fastify/helmet`, `@fastify/rate-limit`, `jose`           |
| Database & validation  | Drizzle ORM, `better-sqlite3`, Drizzle Kit, Zod 4 (`@welyt/shared`)                  |
| Routing and layout     | Expo Router, React Native Screens, Safe Area Context, Gesture Handler                |
| UI and animation       | Reanimated, Worklets, Bottom Sheet, Keyboard Controller, SVG, Lucide, DateTimePicker |
| Data and forms         | TanStack React Query, Zustand, React Hook Form, Zod, Hook Form resolvers             |
| Calculations and dates | Decimal.js, date-fns                                                                 |
| Storage and security   | AsyncStorage, SecureStore, Local Authentication                                      |
| Device and files       | NetInfo, Document Picker, File System, Sharing, Notifications, Haptics, Linking      |
| Charts and lists       | Gifted Charts, Linear Gradient, FlashList                                            |
| Expo support           | Dev Client, Constants, Font, Splash Screen, Status Bar, System UI, Updates, Insights |
| Web                    | React DOM, React Native Web, Expo Metro Runtime                                      |

Authentication, session rotation, SecureStore token persistence, React Query, Zustand, React Hook
Form, and Expo Router protected route groups are wired up across `packages/shared`, `apps/api`, and
`apps/mobile`. Financial tracking modules and charts remain to be wired.

## Branding and conventions

[apps/mobile/assets/logo.svg](./apps/mobile/assets/logo.svg) is the branding source. The brand
colors are navy `#26333c` and peach `#efb397`; the raster assets provide the launcher icon, Android
adaptive/themed icons, native splash image, and web favicon. The mobile screen currently loads
`apps/mobile/assets/icon.png`.

[tsconfig.base.json](./tsconfig.base.json) defines shared strict TypeScript settings across both
workspaces, including unchecked-index and exact-optional-property checks, explicit return-path
checks, and `verbatimModuleSyntax`. Use type-only imports where required. Mobile screens use React
Native primitives and `StyleSheet.create`; preserve the root `GestureHandlerRootView` when adding
providers or navigation.

Prettier uses single quotes, trailing commas, and a 100-column print width. EditorConfig specifies
two-space indentation and LF line endings. Mobile uses Expo's flat ESLint config with
`eslint-config-prettier`, and the API uses `typescript-eslint` with `eslint-config-prettier`.

## Local references and privacy

`local/` is Git-ignored and holds local mockups and handoff references, not production application
code. Browser prototypes simulate changes in memory; they do not update a workbook or application
database.

`local/mockups/private-preview/` contains private financial records. Do not commit, publish, upload,
or publicly serve that directory or the entire mockup directory. Use sanitized previews when
sharing designs, and inspect the upload archive before any remote build rather than relying on
Git ignore rules alone.

## License

See [LICENSE](./LICENSE).
