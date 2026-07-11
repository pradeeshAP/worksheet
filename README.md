# ASCENDING SOFTWARES — Daily Work Management System

A production-grade **enterprise frontend** for an internal daily work management platform.
Built entirely on the frontend with realistic mock data — every button, modal, filter,
search, calendar interaction and review flow works against in-memory state, ready for a
backend to be wired in later.

> Design language inspired by Linear, Vercel, Atlassian/Jira, Microsoft 365 and Notion.

## Tech stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4** design tokens (OKLCH) with full **light / dark** theming
- **shadcn/ui**-style component library (Radix primitives) — hand-authored
- **Lucide React** icons · **Motion** (Framer Motion) animations
- **FullCalendar** (month / week / day / agenda / list views, drag-drop, resize)
- **React Hook Form** + **Zod** validation
- **Recharts** analytics · **Sonner** toasts · **cmdk** command palette

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
```

### Demo sign-in

On the login screen use the one-click **Super Admin** / **Employee** buttons, or sign in
with any seeded email (e.g. `aarav.menon@ascending.io`) and the demo password:

```
ascending123
```

- **Super Admin** (Aarav Menon) — full control: manage employees, review updates, edit permissions.
- **Employee** (Rohan Gupta) — scoped access driven by per-user permissions.

## Feature map

| Area | Highlights |
| --- | --- |
| **Auth** | Login, Signup, Forgot / Reset password, password strength, Google & Microsoft SSO (UI), remember-me |
| **Shell** | Sidebar, breadcrumb, global ⌘K search, live digital clock, notifications, theme toggle, profile menu |
| **Dashboard** | 6 KPI cards, productivity charts (daily/weekly/monthly), attendance, recent activity/comments/updates, mini-calendar, quick employee search, clock widget |
| **Daily Work Updates** | Full submission form (draft/submit/preview), table / card / timeline views, rich filters, detail drawer, threaded review comments, approve / reject / needs-changes / reviewed |
| **Calendar** | FullCalendar with 5 views, 8 colour-coded categories, drag & drop, resize, quick-add, event details + edit dialog, category filters, upcoming list, mini calendar |
| **Employees** | Table & card directory, search + filters, pagination, create/edit modal with permissions editor, deactivate / delete / reset password, full profile page (Profile, Work History, Timeline, Comments, Calendar, Permissions) |
| **Notifications** | Notification centre with type filters, unread badges, mark-read, delete |
| **Settings** | Profile, Appearance (theme), Notification prefs, Security (change password, sessions & devices, delete account), Permissions, Company info |
| **Roles & Permissions** | `SUPER_ADMIN` vs `EMPLOYEE` with 8 granular capabilities gating UI and routes |

## Architecture

```
src/
├── app/                      # App Router routes
│   ├── (auth)/               # login, signup, forgot / reset password
│   └── (app)/                # authenticated shell: dashboard, work-updates, calendar, employees, notifications, settings
├── components/
│   ├── ui/                   # design-system primitives (button, card, dialog, table…)
│   ├── shared/               # cross-feature building blocks (charts, badges, avatar, pagination…)
│   └── shell/                # sidebar, topbar, digital clock, global search, notification bell
├── features/                 # feature modules (dashboard, work-updates, calendar, employees, notifications, settings, auth)
├── contexts/                 # AuthProvider + AppProvider (in-memory state + CRUD)
├── hooks/                    # useClock, useMediaQuery, usePermissions
├── services/                 # mockApi — async boundary to swap for a real backend
├── data/                     # seeded mock JSON (employees, projects, work updates, events, notifications)
├── constants/                # nav, departments, categories, permission metadata
├── types/                    # domain types
└── lib/                      # utils + analytics helpers
```

State lives in two React contexts (`AuthProvider`, `AppProvider`); all mutations are pure
in-memory updates. `src/services/mock-api.ts` documents the intended network boundary so
data fetching can be moved to a real API without touching the UI.

## Notes

- Theme preference is persisted (`next-themes`); session persists to `localStorage`.
- Fully responsive — desktop, laptop, tablet and mobile.
- No backend: this repo is the frontend only, as specified.
