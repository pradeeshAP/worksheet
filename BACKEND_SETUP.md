# ASCENDING DWMS — Backend Setup (`server/`)

This is the custom NestJS + Prisma + PostgreSQL API for Ascending Software's Daily Work
Management System. It lives in `server/`, alongside the Next.js frontend at the repo root, as
its own standalone Node project. **The frontend is now fully wired to it** — there is no mock
data anywhere in this repo anymore (`src/data/` has been deleted).

## Current state: what's real, what's not

**Fully built, live-tested, and verified working end-to-end** (not just typechecked — actually
exercised through a real browser against a real local Postgres, with several real bugs found
and fixed along the way, not just assumed to work):

- **Auth**: login, logout, refresh, `/auth/me`, change-password, list/revoke sessions — all
  cookie-based JWT, all real. The frontend's `src/contexts/auth-context.tsx` calls the real API;
  nothing is mocked.
- **Employee/team data**: the actual Ascending Software team — Firstlin Joseph (CTO, Super
  Admin), Sivan Tharmamoorthy (Technical Project Manager), Goldwin Samuel (Tech Lead), Ramya
  Deva Pitchai (UI/UX Lead), Praisy Onyx (Business Analyst), Pradeesh A P and Nikesh (Junior
  Software Developers) — seeded with the real reporting hierarchy you specified (Sivan's "team"
  visibility scope walks the reporting sub-tree down to Goldwin, Ramya, and — transitively,
  through Ramya's own direct reports — Praisy, Pradeesh, and Nikesh; Ramya's own scope covers
  exactly Praisy, Pradeesh, and Nikesh). Verified live: logging in as each of Sivan, Ramya, and
  Pradeesh in a real browser shows exactly the right people and nothing more, both in the
  employee directory and in the dashboard's teammate count.
- **Business API**: employees (full CRUD + resend-invite + self-vs-admin edit separation),
  teams (read), work-updates (CRUD + comments + remarks with the rework rule + verify + review +
  file attachments), calendar events, notifications, attendance (clock in/out, breaks), an
  activity feed, and the `>3-days-overdue` scheduled job — all server-enforced, all scoped by
  the real reporting hierarchy, none of it trusting the client.
- **Activation flow**: unchanged from the previous pass, still fully real (see below).
- **Login page**: real per-account quick-login buttons for the 7 real people (pre-launch/UAT
  convenience — see the warning in `src/constants/demo-team.ts`, **delete this before opening
  the app beyond the founding team**).
- **Nav-level access control**: confirmed live — a restricted account (Pradeesh) doesn't even
  have an "Employees" link in its menu, because the server-side permission/visibility model
  drives it, not a client-side assumption.

- **Real work-update history**: 309 real task records imported from the team's Excel tracker
  (`Project YDOT_814551.xlsx`, "All Tasks" + "Shree Nikesh" sheets — see
  `server/prisma/import-work-updates.ts`), covering Jun 7 – Aug 13, 2026 across all 6
  non-founder employees. Two verified data-entry errors (dates typed MM-DD instead of the
  sheet's usual DD-MM, one of which produced an impossible future date for an already
  "in progress" row) were corrected using cross-checks against neighboring rows and each row's
  own End Date — documented in the extraction script, not silently guessed.

- **Docker + CI**: `server/Dockerfile` is a multi-stage, non-root, healthcheck-equipped
  production build. `docker build -t ascending-dwms-api server` builds it.
  `.github/workflows/api-ci.yml` runs on every push/PR touching `server/`: lint, typecheck, unit
  tests, the e2e suite against a real Postgres service container, a production build, and a
  separate job that builds the Docker image. Every one of those steps was run for real against a
  local Postgres before being called done, not just written and assumed — see the bugs list
  below for what that caught.
- **Unit test coverage**: 118 tests across 11 suites, covering every CRUD service —
  `employees.service.spec.ts`, `work-updates.service.spec.ts`, `calendar.service.spec.ts`,
  `notifications.service.spec.ts`, `attendance.service.spec.ts` — mocking Prisma and collaborator
  services directly (matching the repo's existing lightweight test style, no NestJS TestingModule
  ceremony), plus the pure-logic suites (permissions, visibility, password policy, secure
  tokens, the overdue-job's date math). The `activation.e2e-spec.ts` e2e suite runs against a
  real Postgres — both its tests pass.

**Not built this pass — a real, honest gap:**
- "Forgot password" (the pre-existing `/forgot-password` page) still isn't wired to anything
  real — there's no backend password-reset-via-email flow, only the authenticated
  change-password endpoint and the admin's "mark for reset" stub (see below).
- Session `location` is the raw IP address, not resolved to a real geographic location (no geo
  provider wired up).
- Real production infra — secrets manager, uptime/error monitoring, DB backups, Redis-backed
  rate limiting for multi-instance deployments — none of this was ever in scope; still isn't.

## Real bugs found and fixed by actually running this, not by reading the code

Live testing across several passes surfaced real, non-obvious bugs. None of these would have
been caught by a code read alone:

1. `.env` wasn't loaded before config validation ran — `dotenv` was never wired up.
2. A method-level `@UsePipes(zodSchema)` validated *every* handler argument, including route
   params, against the body schema.
3. The CSRF session identifier read a cookie (`refresh_token`) not sent on most routes.
4. The global exception filter mapped any non-`HttpException` (like the CSRF library's own
   rejection) to an opaque 500 instead of its real status.
5. `ActivationToken.createdById` had an implicit `ON DELETE RESTRICT` that would have
   permanently blocked deleting any admin who'd ever sent an invite.
6. **Zod schemas built via `.partial()` from a schema with `.default()` fields silently refilled
   omitted fields with their defaults** — meaning any partial `PATCH` (e.g. updating just an
   employee's bio) would have silently reset their `role` back to `EMPLOYEE`, work-update status
   fields back to their defaults, and calendar event `allDay`/`recurrence` likewise. This is a
   real privilege-escalation-adjacent data-corruption bug, not a cosmetic one. Fixed by building
   every `update*Schema` from a defaults-free base instead of `.partial()`-ing the create schema.
7. `app.enableCors()` was registered *after* other middleware (helmet, CSRF) in `main.ts`. When
   an earlier middleware rejected a request, Express's chain short-circuited before CORS headers
   were ever attached — so the browser reported a misleading "blocked by CORS policy" instead of
   the real 401/403, actively hiding the next bug during testing.
8. **The `csrf-csrf` library's `generateToken()` defaults to reusing and re-validating any
   existing CSRF cookie rather than always minting a fresh one.** Any stale cookie left over from
   an earlier session — including the completely normal case of the access token silently
   rotating via `/auth/refresh`, which changes the session identifier the cookie was bound to —
   made the token-mint endpoint *throw* instead of just issuing a new token, permanently
   breaking every CSRF-protected action for that browser session. This is a real bug that would
   have affected genuine users, not just repeated test sessions. Fixed by always overwriting on
   `GET /auth/csrf-token`.
9. **Zod's `.optional()` accepts `undefined` but rejects an explicit `null`.** Every "extended
   profile" field on `Employee` (bio, DOB, gender, blood group, emergency contact, social links,
   etc.) is a nullable DB column, and every one of them was `null` on the freshly-seeded real
   employees since personal details weren't collected yet. The edit dialog spreads the full
   employee record back into its PATCH payload — completely normal for an edit form — so *every
   single edit of any real employee* 400'd on ~15 fields at once. This is exactly the bug you
   reported ("couldn't edit the employee details... validation failed"). Fixed by adding
   `.nullable()` to every such field in `create-employee.dto.ts` (which `update-employee.dto.ts`
   is built from), plus the same fix pre-emptively applied to `location`/`description`/
   `reminderMinutes` on calendar events, which had the identical nullable-column-vs-`.optional()`
   shape and would have failed the same way the first time anyone edited an event with those
   unset. Work-update fields were audited too but are all backed by non-nullable `String @db.Text`
   columns with app-level defaults, so they were never exposed to this bug.
10. Relatedly, `EmployeesService.update()` built its Prisma `data` object via `...dto` spread,
    which TypeScript couldn't type-check against Prisma's checked/unchecked update-input union
    once `reportingManagerId` and the JSON `emergencyContact` field could legitimately be `null`
    — and a raw JS `null` isn't valid for a Prisma `Json?` column update anyway (it needs the
    `Prisma.JsonNull` sentinel to mean "clear this field", since `null` alone is ambiguous with
    "don't touch it"). Fixed by building the update `data` object explicitly, field by field,
    matching `create()`'s style, with `Prisma.JsonNull` used for an explicit `emergencyContact`
    clear.
11. **`package.json`'s `start:prod` script pointed at `dist/main.js`, which has never existed** —
    `nest build`'s actual output is `dist/src/main.js` (the compiler preserves the `src/`
    prefix). Running `npm run start:prod` — the literal command a production deploy would use —
    would have crashed immediately with `MODULE_NOT_FOUND` before the server ever bound to a
    port. Caught while writing the Dockerfile's `CMD`, which needed the real path; confirmed by
    actually running `npm run start:prod` and watching it boot cleanly for the first time.
12. **`CalendarService`'s SUPER_ADMIN bypass in `update()`/`remove()` was unreachable dead code.**
    Both methods correctly special-case `actor.role === "SUPER_ADMIN"` to allow editing/deleting
    any event — but the visibility check that runs *first* (`assertVisible`, shared by every
    calendar read/write path) never granted admins that same bypass, so a SUPER_ADMIN who wasn't
    the owner or an invited attendee of a private (non-broadcast-category) event got a 404 from
    `assertVisible` before ever reaching the branch meant to let them through. Every other module
    (employees, work-updates, attendance) grants this bypass via the shared
    `VisibilityContextService`; `CalendarService` had its own hand-rolled visibility check that
    never got the same treatment. Found while writing `calendar.service.spec.ts`'s first
    SUPER_ADMIN test — it failed with a 404 the test didn't expect, which is what surfaced this.
    Fixed by adding the same bypass to `assertVisible` and `findAllVisibleTo`; verified live via
    the API (a private event created by Ramya was invisible to Firstlin before the fix, fully
    visible/editable after).
13. **`completeActivationSchema`'s cross-field `.refine()` (password === confirmPassword) ran at
    the Zod-validation-pipe layer, before the controller ever calls `ActivationService.complete()`
    — meaning a request with a bogus/expired token AND mismatched passwords always 400'd on the
    password mismatch, never reaching the token lookup, and never returning the generic 404 the
    endpoint is supposed to give for any invalid-token case.** This is exactly the kind of
    information leak the endpoint's design was meant to prevent (never reveal which check failed
    first). Fixed by removing the cross-field refine from the DTO and letting
    `ActivationService.complete()` check the token's validity first, the password match second —
    caught by its own e2e test, not by inspection.

The reported "invalid csrf data" and "couldn't fetch data" symptoms in an earlier bug report were
not independently reproduced — most likely they were earlier manifestations of bugs #3/#7/#8
above rather than a separate issue; no new CSRF or CORS failure occurred anywhere in live testing
across every module (employees, work-updates, comments, remarks, verify, review, calendar events,
notifications, attendance, attachments, sessions, change-password).

Also fixed along the way: employee self-edit could touch privileged fields (role, permissions,
status) with no server-side check beyond the blanket `canManageEmployees` gate, which itself
blocked users from editing their *own* basic profile — replaced with a proper
self-vs-admin field allowlist (`SELF_EDITABLE_FIELDS` in `employees.service.ts`); disabling an
employee didn't actually revoke their live sessions despite the `RefreshToken` infrastructure
existing to do exactly that; and an uploaded attachment's internal disk storage key was leaking
into API responses.

## One deliberate spec deviation

The task spec's §3 asks for `Employee.status` to be `invited | active | disabled`. This
codebase already has a 4-value `EmployeeStatus` (`active | inactive | on_leave | invited`) used
throughout the frontend. The Prisma schema reuses the existing 4-value enum, and
login/activation gate on `status === 'active'` (treating `'inactive'` as "disabled").

## Local setup

```bash
cd server
npm install
cp .env.example .env
# Generate real secrets:
#   openssl rand -hex 32   (for JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, CSRF_SECRET)

docker compose up -d              # starts Postgres on :5432
npx prisma migrate deploy         # applies existing migrations (see prisma/migrations/)
npm run prisma:seed               # seeds the real 7-person team — see prisma/seed.ts

npm run start:dev                 # API on http://localhost:4000
```

No Docker? On macOS, Homebrew Postgres works just as well — see the previous version of this
doc in git history for the exact commands, or:
```bash
brew install postgresql@16
export LC_ALL="en_US.UTF-8"
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
pg_ctl -D /opt/homebrew/var/postgresql@16 -l /tmp/pg.log start
createdb ascending_dwms
# point DATABASE_URL in .env at postgresql://<your-mac-username>@localhost:5432/ascending_dwms
```

## Docker & CI

```bash
cd server
docker build -t ascending-dwms-api .        # multi-stage, non-root, ~production-sized image
docker run --rm -p 4000:4000 --env-file .env ascending-dwms-api
```
Migrations are a separate step, not baked into the image start — run
`npx prisma migrate deploy` against the target database yourself (from CI, a one-off job, or by
hand) before or right after the container starts, the same way you would locally.

`.github/workflows/api-ci.yml` runs automatically on every push/PR that touches `server/`: lint,
typecheck, the full unit suite, the e2e suite against a real `postgres:16-alpine` service
container, a production build, and a Docker image build. It runs once this repo is pushed to
`pradeeshAP/worksheet` on GitHub and Actions is enabled for it.

**Seed data**: `server/prisma/seed.ts` creates the real 7-person team with the real reporting
hierarchy and permissions described above. Every seeded account shares one password
(`Ascending@2026`, see `DEMO_LOGIN_PASSWORD` in both `seed.ts` and
`src/constants/demo-team.ts` — keep them in sync by hand) purely so the team can log in
immediately during UAT. **This must not survive into real production** — real employees should
go through the invite/activation flow instead, and `src/constants/demo-team.ts`'s quick-login
buttons should be deleted from the login page.

**Frontend**: set `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000` in the root app's
`.env.local`. `npm run dev` at the repo root as usual — every page now loads real data from the
API.

## Security decisions (for review)

| Area | Decision |
|---|---|
| Password hashing | `argon2id`, library default cost params. |
| Password policy | Min 10 chars, not purely numeric, at least one letter, not equal to the user's email or name — enforced identically on activation and on the authenticated change-password endpoint. Client mirror in `src/lib/password-policy.ts`, kept in sync by hand with `server/src/common/password-policy.ts`. |
| Access token | JWT, `httpOnly` + `Secure` (prod) + `SameSite=strict` cookie, 15 min expiry. |
| Refresh token | Opaque random 48-byte token, only its SHA-256 hash persisted, rotated on every use, revocable per-session (see `GET/DELETE /auth/sessions`) or all-at-once (`revokeAllSessions`, called automatically when an employee is disabled or deleted, or changes their password). 30-day expiry. |
| Activation token | `crypto.randomBytes(32)` → SHA-256 hash persisted, raw value never stored, 48h expiry, resend invalidates the previous token first. |
| Change password | Requires the current password server-side (never trusts an authenticated session alone), same policy as activation, revokes every *other* session on success while keeping the requesting one alive. |
| Login | Generic "Incorrect email or password" for every failure mode. Per-account lockout after 5 failures / 15 min (in-memory — move to Redis before horizontally scaling), plus a 5-req/min per-IP throttle. |
| Self-service profile edits | A named allowlist of safe fields (name, phone, location, bio, skills, contact/social links, etc.) — role, permissions, status, workVisibility, department, designation, email, employeeId, reportingManagerId, teamId/teamRole are admin-only, enforced server-side in `EmployeesService.update`, not just hidden in the UI. |
| CORS | Exact-origin allow-list, registered **first** in the middleware chain (see bug #7 above) so every response — including rejections — carries the right headers. |
| CSRF | Double-submit cookie, always freshly minted (see bug #8 above), applied to every cookie-authenticated mutating route except `/auth/login`, `/auth/refresh`, and `/activation/*`. |
| File uploads | Local disk storage behind a swappable `StorageService` interface (ready for an S3 implementation later); storage keys are server-generated UUIDs, never derived from user input; downloads re-check the same visibility rules as the parent work update; the internal storage key is stripped from every API response. |
| Error responses | One consistent JSON shape via a global exception filter, including for non-Nest errors (like the CSRF library's own rejections); stack traces logged server-side only. |
| Response sanitization | A global interceptor strips `passwordHash`/`tokenHash`/`storagePath`-shaped keys from every response body. |
| Validation | `zod` on every controller input, with update schemas built from a defaults-free base (see bug #6) so partial updates can never silently reset fields the caller didn't touch. |

## Repo hygiene note

`worksheet/` (repo root) is a full duplicate of this app and isn't part of the build. Delete it
yourself when convenient.
