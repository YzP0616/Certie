# CERTIE: ONLINE CERTIFICATION MONITORING SYSTEM
### Official Project Reference & Technical Documentation

| Document Property | Value |
|---|---|
| Project Name | Certie: Online Certification Monitoring System |
| Tagline | Secure. Monitor. Certify. |
| Release Version | v2.0.0 (External Certification Monitoring + Tracking Links) |
| Architecture | Next.js 15 App Router + Chrome Extension Manifest V3 + Supabase PostgreSQL |
| Instructor Website | https://certiedashboard.vercel.app/admin |
| Student Tracking Link Format | https://certiedashboard.vercel.app/track/[token] |
| Student Dashboard Location | Certie Chrome Extension (Student Certification Portal) |

> IMPORTANT SCOPE NOTE
> Certie does NOT host third-party course questions, scrape protected external websites, bypass platform authentication, or automatically read private lesson progress or quiz scores inside external platforms.

---

## TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [Main Features (Implemented vs. Planned)](#2-main-features-implemented-vs-planned)
3. [Technology Stack](#3-technology-stack)
4. [Project Structure](#4-project-structure)
5. [Live Website Links](#5-live-website-links)
6. [Installation and Local Development](#6-installation-and-local-development)
7. [Deployment (Vercel + Supabase)](#7-deployment-vercel--supabase)
8. [Documentation Guides & PDF Manual](#8-documentation-guides--pdf-manual)

---

## 1. PROJECT OVERVIEW

### 1.1 What Certie Is
Certie is a full-stack academic External Certification Monitoring System built to monitor and verify student progress across external online courses and certification platforms such as Cisco Networking Academy, IBM SkillsBuild, Workato Academy, and other partner sites.

### 1.2 Problem It Solves
When instructors assign third-party online courses, they typically lack a unified way to:
1. Automatically enroll students from one shared assignment link and track who has started.
2. Observe browser integrity signals (off-domain visits, tab switches, window focus changes, and fullscreen exits during assessments) while students work on external websites.
3. Collect and verify student certificates/badges separately from course completion status in one centralized audit console.

### 1.3 Objectives & Intended Users
- INSTRUCTORS / EVALUATORS: Create external certification assignments, distribute tracking links, monitor student sessions and violation timelines, and verify or reject completion evidence.
- STUDENTS: Open an instructor-provided tracking link in desktop Google Chrome, enroll automatically, acknowledge monitoring disclosures, launch the external course via the Certie Chrome Extension, and submit completion evidence.

### 1.4 How the Monitoring System Works
1. ASSIGNMENT & TRACKING LINK: An instructor creates a certification assignment on the dashboard (specifying platform, `external_url`, allowed domains, target sections, and monitoring policy) and generates a unique tracking link (`/track/[token]`).
2. ENROLLMENT & EXTENSION HANDSHAKE: A student opens the tracking link, verifies their identity (Student ID + Full Name + Section, or Supabase account), and is enrolled in `enrollments` without duplicates. The page confirms the Certie Chrome Extension is installed via a scoped content bridge (`trackingBridge.js`).
3. BROWSER MONITORING: Once the student acknowledges the monitoring rules, Certie creates or resumes a `monitoring_sessions` record and redirects the tab to `external_url`. While the session is `ACTIVE`, the Manifest V3 background service worker logs allowed vs. off-domain URLs (`chrome.tabs.onUpdated`), tab switches (`chrome.tabs.onActivated`), window focus loss (`chrome.windows.onFocusChanged`), and fullscreen exits in `ASSESSMENT` mode (`chrome.windows.onBoundsChanged` and window state checks).
4. OFFLINE-RESILIENT SYNC: Events are written to `chrome.storage.local` first and batch-synced to Supabase (`sync_monitoring_events`), retrying automatically via `chrome.alarms` and browser `online` listeners if connectivity drops.
5. EVIDENCE & VERIFICATION: After finishing the external course, the student opens the Student Certification Portal inside the extension to submit a public badge/certificate URL and/or upload a certificate image or PDF. Instructors review and mark submissions `VERIFIED` or `REJECTED` in the dashboard.

---

## 2. MAIN FEATURES (IMPLEMENTED VS. PLANNED)

### 2.1 Implemented Features

| Area | Implemented Capability | Status |
|---|---|---|
| Instructor Authentication | Supabase Auth (email/password) and labeled Academic Demo PIN sign-in | Implemented |
| Certification Management | Create, publish, edit, archive, and delete external certification assignments | Implemented |
| External Platforms | Cisco Networking Academy, IBM SkillsBuild, Workato Academy, and Other External Platform with automatic domain allowlists | Implemented |
| Tracking Links | Generate, copy, regenerate, deactivate, and reactivate unique `/track/[token]` links | Implemented |
| Student Enrollment | Automatic enrollment via tracking links or section targeting with duplicate prevention and anti-impersonation checks | Implemented |
| Monitoring Policies | Course Monitoring (logs activity without auto-terminating on ordinary tab switches) and Assessment Monitoring (fullscreen + configurable violation threshold + optional auto-termination) | Implemented |
| Chrome Extension (MV3) | Toolbar popup (`popup.html`), Student Certification Portal (`portal.html`), scoped tracking-page bridge (`trackingBridge.js`), and background service worker (`background.js`) | Implemented |
| Activity & Violation Logging | Visited URLs (allowed vs. off-domain), tab switches, window focus loss, fullscreen exits, and portal clipboard/DevTools shortcuts with cooldown deduplication and offline queue | Implemented |
| Completion Evidence | Public certificate/badge URL submission and PNG/JPG/WEBP/PDF file upload (max 2 MB) with completion date and notes | Implemented |
| Instructor Verification | Separate `enrollment_status` (`ASSIGNED`, `IN_PROGRESS`, `COMPLETED`) and `verification_status` (`PENDING`, `VERIFIED`, `REJECTED`) with instructor notes | Implemented |
| Audit Trails | Session detail page showing start/end times, duration, visited external URLs, and chronological event timeline | Implemented |

### 2.2 Planned / Not Yet Implemented Features

| Area | Limitation / Planned Status | Status |
|---|---|---|
| External Platform API / LTI Sync | `shared/src/platforms/index.ts` provides modular `PlatformAdapter` hooks (`MANUAL_EVIDENCE` mode) for future authorized Cisco, IBM, or Workato integrations; reading third-party quiz scores or lesson progress is not available | Planned |
| Standalone Student Web Dashboard | Students do not have a separate student website homepage; ongoing assignments, active sessions, and evidence submission live inside the Certie Chrome Extension (`portal.html`) | Not Separate Web App |
| Chrome Web Store Distribution | Currently distributed as an unpacked build (`extension/dist`) and ZIP archive (`release/certie-extension.zip`) via Developer Mode | Planned |
| Mobile Browsers | Desktop Google Chrome (Windows, macOS, Linux) only; Chrome on Android and iOS cannot run unpacked MV3 extensions | Not Supported |

---

## 3. TECHNOLOGY STACK

| Layer | Technologies Used |
|---|---|
| Instructor Dashboard (`dashboard/`) | Next.js 15.1.3 (App Router), React 19.0.0, TypeScript 5.7.2, Tailwind CSS 3.4.17, Lucide React 0.469.0 |
| Chrome Extension (`extension/`) | Chrome Extension Manifest V3, React 19.0.0, TypeScript 5.7.2, Vite 6.0.5, Tailwind CSS 3.4.17, Lucide React 0.469.0, `@supabase/supabase-js` 2.49.1 |
| Shared Package (`shared/`) | TypeScript types, policy constants, and modular external platform adapters (`@certie/shared`) |
| Backend & Database (`supabase/`) | Supabase PostgreSQL, Row Level Security (RLS), PL/pgSQL `SECURITY DEFINER` RPCs, Supabase Auth |
| Hosting & Tooling | Vercel (Next.js dashboard), npm workspaces, Node.js (`node:test` test suite) |

---

## 4. PROJECT STRUCTURE

```text
certie/
├── dashboard/                  # Next.js App Router Instructor Dashboard & public /track/[token]
│   ├── src/app/
│   │   ├── page.tsx            # Instructor sign-in landing page (/)
│   │   ├── admin/              # Protected instructor console routes
│   │   │   ├── page.tsx        # Student monitoring overview (/admin)
│   │   │   ├── certifications/ # Assignment CRUD & tracking links (/admin/certifications)
│   │   │   ├── evidence/       # Completion evidence review queue (/admin/evidence)
│   │   │   └── sessions/[id]/  # Session telemetry & chronological audit trail
│   │   ├── track/[token]/      # Public student tracking-link landing page
│   │   └── api/                # Server-side Next.js API routes (auth, admin, tracking)
│   ├── src/components/         # Dashboard UI components
│   ├── src/lib/                # Server-only Supabase admin client, auth cookies, tracking tokens, queries
│   ├── .env.example            # Template for dashboard environment variables
│   └── package.json
│
├── extension/                  # Chrome Extension Manifest V3 (Vite + React + TypeScript)
│   ├── public/
│   │   ├── manifest.json       # MV3 manifest (permissions: storage, tabs, alarms)
│   │   └── icons/              # Generated 16, 32, 48, 128px Certie PNG icons
│   ├── src/
│   │   ├── background/         # MV3 service worker (tab, URL, focus, fullscreen, alarm sync)
│   │   ├── content/            # trackingBridge.ts (scoped strictly to /track/ routes)
│   │   ├── monitoring/         # eventQueue.ts (offline queue + deduplication) & usePortalMonitor.ts
│   │   ├── popup/              # Toolbar popup (popup.html -> PopupApp.tsx)
│   │   ├── portal/             # Student Certification Portal (portal.html -> PortalApp.tsx)
│   │   └── services/           # supabase.ts, storage.ts, monitoringService.ts
│   ├── dist/                   # Built unpacked Chrome extension (created by npm run build:extension)
│   ├── .env.example            # Template for extension environment variables
│   └── package.json
│
├── shared/                     # Shared TypeScript package (@certie/shared)
│   └── src/
│       ├── types/index.ts      # Shared database & UI types
│       ├── constants/index.ts  # Policy defaults, status labels, readiness acknowledgements
│       └── platforms/index.ts  # Platform adapters (Cisco, IBM, Workato, Other)
│
├── supabase/                   # Database schema, migrations, and seed data
│   ├── schema.sql              # Complete schema, RLS policies, and SECURITY DEFINER RPCs
│   ├── seed.sql                # Sample Cisco, IBM SkillsBuild, and Workato assignments
│   └── migrations/             # Incremental SQL migrations (001, 002, 003_tracking_links.sql)
│
├── docs/                       # Documentation, screenshots, and PDF manual
│   ├── Certie_User_Manual.pdf  # Illustrated PDF user & extension manual
│   ├── USER_GUIDE.md           # Complete Instructor & Student manual
│   ├── EXTENSION_GUIDE.md      # Chrome Extension installation, usage & troubleshooting
│   └── images/                 # Captured application screenshots
│
├── scripts/                    # Utility scripts (generate-icons, package-extension, build-manual-pdf)
├── tests/                      # Automated checks (certie-core.test.mjs)
├── release/                    # Packaged certie-extension.zip (created by npm run zip:extension)
├── package.json                # Root workspace scripts
└── README.md
```

---

## 5. LIVE WEBSITE LINKS

| Portal / Page | URL | Access Notes |
|---|---|---|
| Instructor Sign-In | https://certiedashboard.vercel.app/ | Choose Supabase Auth or Demo PIN Mode |
| Instructor Console | https://certiedashboard.vercel.app/admin | Requires instructor authentication |
| Student Tracking Page | https://certiedashboard.vercel.app/track/[token] | `[token]` is a placeholder for the unique per-assignment token generated by an instructor; opening `/track/[token]` literally displays "Tracking Link Unavailable" |
| Student Dashboard | Inside the Certie Chrome Extension | Click the Certie toolbar icon and choose Open Student Portal (`portal.html`) |

---

## 6. INSTALLATION AND LOCAL DEVELOPMENT

### 6.1 Prerequisites
1. Node.js (v20+ recommended) and npm — verify with `node -v` and `npm -v`.
2. Git — to clone the repository.
3. Desktop Google Chrome — required to load and test the unpacked extension.
4. A Supabase project — free tier supported.

### 6.2 Clone Repository & Install Dependencies

```bash
git clone <your-repository-url>
cd certie
npm install
```

### 6.3 Initialize the Supabase Database
1. Open your Supabase project and go to SQL Editor.
2. Run [supabase/schema.sql](supabase/schema.sql) to create all 6 tables (`profiles`, `certifications`, `enrollments`, `monitoring_sessions`, `monitoring_events`, `completion_evidence`), indexes, RLS policies, and `SECURITY DEFINER` RPC functions.
   - Note: If upgrading an older v1 database, run [supabase/migrations/002_external_certifications.sql](supabase/migrations/002_external_certifications.sql) and [supabase/migrations/003_tracking_links.sql](supabase/migrations/003_tracking_links.sql), then apply the RPC functions from `supabase/schema.sql`.
3. Optional sample data: Run [supabase/seed.sql](supabase/seed.sql) to populate 3 sample certifications (Cisco Networking Academy, IBM SkillsBuild, Workato Academy) with active tracking tokens.
4. For Instructor Supabase Auth: Add an instructor email/password account under Authentication -> Users.

### 6.4 Configure Environment Variables
Never commit `.env` or `.env.local` files or expose service-role keys.

1. INSTRUCTOR DASHBOARD (`dashboard/.env.local`):
   Copy `dashboard/.env.example` to `dashboard/.env.local` (`cp dashboard/.env.example dashboard/.env.local`) and configure:

   | Variable | Purpose | Scope |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Public + Server |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key | Public + Server |
   | `SUPABASE_SERVICE_ROLE_KEY` | Privileged Supabase service-role key | Server-only (never prefix with `NEXT_PUBLIC_`) |
   | `CERTIE_AUTH_SECRET` | Secret for signing HTTP-only session cookies | Server-only |
   | `NEXT_PUBLIC_ENABLE_DEMO_PIN` | `true` for Demo PIN mode, `false` to disable | Public + Server |
   | `CERTIE_DEMO_PIN` | Demonstration PIN (default `2026` in `.env.example`) | Server-only |

2. CHROME EXTENSION (`extension/.env`):
   Copy `extension/.env.example` to `extension/.env` (`cp extension/.env.example extension/.env`) and configure:

   | Variable | Purpose | Scope |
   |---|---|---|
   | `VITE_SUPABASE_URL` | Supabase project URL | Extension build |
   | `VITE_SUPABASE_ANON_KEY` | Supabase public anon key | Extension build |

### 6.5 Build Extension, Package ZIP & Run Dashboard

```bash
# Build unpacked Chrome extension into certie/extension/dist
npm run build:extension

# Optional: create certie/release/certie-extension.zip for student distribution
npm run zip:extension

# Start the Next.js Instructor Dashboard locally at http://localhost:3000
npm run dev:dashboard
```

Additional root scripts available in `package.json`: `npm run dev:extension`, `npm run build:dashboard`, and `npm run build`.

### 6.6 Load the Extension in Desktop Google Chrome
1. Open Google Chrome and navigate to `chrome://extensions`.
2. Turn ON Developer mode (top-right toggle).
3. Click Load unpacked and select `certie/extension/dist` (or the extracted `certie-extension.zip` folder containing `manifest.json`).
4. Pin Certie from the Extensions puzzle menu in the Chrome toolbar.

### 6.7 Run Type Checks and Tests

```bash
npm run typecheck
node --test tests/certie-core.test.mjs
```

---

## 7. DEPLOYMENT (VERCEL + SUPABASE)

1. SUPABASE PRODUCTION PROJECT:
   - Execute `supabase/schema.sql` (and optionally `supabase/seed.sql`) in your production Supabase SQL Editor.
   - Create instructor accounts under Authentication -> Users.

2. VERCEL DASHBOARD DEPLOYMENT:
   - Import the repository in Vercel and set Root Directory to `dashboard`.
   - Under Project Settings -> Environment Variables, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CERTIE_AUTH_SECRET`, `NEXT_PUBLIC_ENABLE_DEMO_PIN` (`false` recommended in production), and `CERTIE_DEMO_PIN` (if Demo PIN is enabled).
   - Deploy. Your Instructor Console will run at `https://certiedashboard.vercel.app/admin` (or your assigned Vercel domain).

3. PRODUCTION EXTENSION DISTRIBUTION:
   - Set production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `extension/.env`.
   - Note: `extension/public/manifest.json` already covers Vercel preview/production `/track/` links. If you attach a custom domain to Vercel, add that domain's `/track/` match pattern to `content_scripts` in `extension/public/manifest.json`.
   - Run `npm run build:extension` and `npm run zip:extension`, then distribute `release/certie-extension.zip` to students.

---

## 8. DOCUMENTATION GUIDES & PDF MANUAL

| Document | Description |
|---|---|
| [docs/Certie_User_Manual.pdf](docs/Certie_User_Manual.pdf) | Illustrated 9-page PDF manual combining overview, instructor guide, student guide, extension setup, and troubleshooting |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Detailed Instructor and Student Markdown manual with embedded UI screenshots |
| [docs/EXTENSION_GUIDE.md](docs/EXTENSION_GUIDE.md) | Step-by-step Chrome Extension build, installation, updates, and troubleshooting guide |
