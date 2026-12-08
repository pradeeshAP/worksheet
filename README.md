<div align="center">

# Ascending DWMS — Daily Work Management System

**A full-stack internal platform for running a software team's daily work: work logs, task reviews, calendars and role-based access.**

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=flat-square&logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Jest](https://img.shields.io/badge/Jest-C21325?style=flat-square&logo=jest&logoColor=white)

<img src=".github/assets/preview.jpg" alt="Ascending DWMS sign-in screen" width="900">

</div>

---

A production-grade internal tool for a software team to run its daily work: employees log
structured daily work updates, leads assign and review tasks, and admins manage the team,
calendar, notifications and company settings — all backed by a real API and database.

This is a **full-stack** application. The repository holds two apps side by side:

| Path        | App                | Stack                                              |
| ----------- | ------------------ | -------------------------------------------------- |
| `/` (root)  | **Frontend**       | Next.js (App Router) · React · TypeScript · Tailwind CSS v4 |
| `/server`   | **Backend / API**  | NestJS · Prisma · PostgreSQL                        |

> For the full backend history — architecture, security decisions, real bugs found and fixed,
> and detailed local setup — see [`BACKEND_SETUP.md`](./BACKEND_SETUP.md).

## What it does

- **Authentication** — JWT access + refresh tokens in httpOnly cookies, argon2id password
  hashing, CSRF double-submit protection, rate limiting, and an account-activation /
  password-reset flow with email delivery.
- **Daily Work Updates** — structured self-reported daily logs (project / module / feature /
  task, issues, blockers, solutions, achievements, tomorrow's plan), with drafts, comments,
  remarks, review (approve / needs-changes / reject / mark-reviewed) and verification.
- **Tasks** — a separate top-down system where the CTO / team leads assign tasks to employees,
  who update status and submit for review from an off-canvas drawer; leads approve / reject /
  verify, with notifications on every action. Edit / review rights can be delegated via the
  `canManageAllTasks` permission.
- **Archive** — a dedicated history screen for completed / verified work updates and tasks,
  filterable by employee, month, and date range (admins see everyone; employees see their own).
- **Bulk import** — upload an Excel/CSV sheet to create tasks or work updates in bulk, with a
  downloadable template and a per-row success/error summary.
- **Employees** — full employee directory and profiles, photo upload, role & permission
  management, work-visibility scoping, teams, invite / resend-invite / reset-password.
- **Calendar** — events (meetings, deadlines, reminders, etc.) with reminders.
- **Notifications & activity feed** — real-time-style in-app notifications and an audit-style
  activity log, plus scheduled jobs for overdue-work flagging and deadline reminders.
- **Settings** — self-service profile (all fields), a custom colour palette (accent /
  background / sidebar) with light/dark theming, notification preferences, security /
  sessions, permission editor, and company info.

## Tech stack

**Frontend:** Next.js (App Router) · React · TypeScript · Tailwind CSS v4 (OKLCH tokens,
light/dark) · shadcn/ui-style components (Radix) · React Hook Form + Zod · Lucide icons ·
Motion · FullCalendar · Sonner.

**Backend:** NestJS · Prisma ORM · PostgreSQL · Zod validation · argon2 · JWT · Multer
(uploads) · `xlsx` (bulk import) · Resend (email) · Jest (~105 unit tests) · Docker +
GitHub Actions CI.

## Getting started (local development)

Prerequisites: Node.js, npm, and a running PostgreSQL instance.

```bash
# 1. Backend — from the repo root
cd server
npm install
npx prisma db push          # sync the schema to your local database
npm run prisma:seed         # seed employees, teams, etc.
npm run start:dev           # NestJS API on http://localhost:4000

# 2. Frontend — in a second terminal, from the repo root
cd ..
npm install
npm run dev                 # Next.js app on http://localhost:3000
```

Environment:

- `server/.env` — `DATABASE_URL`, JWT secrets, and `MAIL_PROVIDER` (`console` for local dev,
  `resend` for real email; see below). Not committed.
- `.env.local` (root) — `NEXT_PUBLIC_API_BASE_URL` (defaults to `http://localhost:4000`).

> **Schema changes:** use `npx prisma db push` (not `prisma migrate dev`) for local schema
> edits in this project. See [`BACKEND_SETUP.md`](./BACKEND_SETUP.md) for why.

### Email delivery

Activation and password-reset emails are sent through [Resend](https://resend.com). Local dev
defaults to `MAIL_PROVIDER=console`, which **logs** the email (and its link) to the server
console instead of sending it — so no real mail is delivered until you switch it on. To send
real email: create a Resend account, verify your sending domain via DNS, then set
`MAIL_PROVIDER=resend` and `RESEND_API_KEY=…` in `server/.env`.

## Testing & checks

```bash
# Backend
cd server && npx tsc --noEmit && npx jest

# Frontend
cd .. && npx tsc --noEmit
```

## Project structure

```
/                 Next.js frontend (App Router)
  src/app/        routes (auth + app shell)
  src/features/   feature UIs (work-updates, tasks, employees, archive, settings, …)
  src/components/ shared UI + shadcn-style primitives
  src/contexts/   auth + app data providers
  src/services/   API client
/server           NestJS backend
  src/            feature modules (auth, employees, work-updates, tasks, calendar, …)
  prisma/         schema, seed, import scripts
```

## Author

Built by **[Pradeesh](https://github.com/pradeeshAP)**.
