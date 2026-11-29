# Certie: Online Certification Monitoring System

**Tagline:** *Secure. Monitor. Certify.*

Certie is an academic **External Certification Monitoring System** combining a **Next.js Instructor Dashboard**, a **Manifest V3 Google Chrome Extension** for students, and a centralized **Supabase PostgreSQL** backend. Instructors assign external courses and certifications from platforms such as **Cisco Networking Academy**, **IBM SkillsBuild**, **Workato Academy**, and other partner platforms; students enroll via unique tracking links, complete browser-monitored learning or assessment sessions through the Certie Chrome Extension, and submit proof of completion for instructor verification.

> **Important Scope Note:** Certie does **not** host third-party course questions, scrape protected external websites, bypass platform authentication, or automatically read private lesson progress or quiz scores inside external platforms.

---

## Table of Contents

- [A. Project Overview](#a-project-overview)
- [B. Main Features](#b-main-features)
- [C. Technology Stack](#c-technology-stack)
- [D. Project Structure](#d-project-structure)
- [E. Live Website Links](#e-live-website-links)
- [F. Installation and Local Development](#f-installation-and-local-development)
- [G. Deployment (Vercel + Supabase)](#g-deployment-vercel--supabase)
- [H. Documentation Guides](#h-documentation-guides)

---

## A. Project Overview

### What Certie Is
Certie is a full-stack browser-based certification monitoring and verification platform designed for academic courses that require students to earn external industry certifications or complete online training modules.

### Problem It Solves
When instructors assign third-party online courses (e.g., Cisco Networking Academy, IBM SkillsBuild, Workato Academy), they typically have no structured way to:
1. Automatically enroll students from a single shared link and track who started the course.
2. Observe basic browser integrity signals (such as off-domain visits, tab switches, or fullscreen exits during assessments) while students work on external sites.
3. Collect and verify student certificates/badges separately from course completion status in one centralized audit console.

### Objectives
- Provide instructors with an end-to-end dashboard to create assignments, generate tracking links, monitor student browser sessions, and verify submitted certificates.
- Provide students with a transparent Chrome extension that checks readiness, opens the assigned course in a monitored tab, queues events reliably even if the internet drops, and submits completion evidence.
- Maintain strict separation between client permissions (`anon` + scoped RPCs) and privileged server operations (`SUPABASE_SERVICE_ROLE_KEY`).

### Who Will Use It
- **Instructors / Evaluators:** Manage external certification assignments, distribute tracking links, inspect session timelines and violations, and verify or reject completion evidence.
- **Students:** Open an instructor-provided tracking link in desktop Google Chrome, enroll, launch the monitored external course via the Certie Chrome Extension, and submit certificate URLs or files.

### How the Monitoring System Works
1. **Assignment & Link Generation:** An instructor creates a certification assignment on the dashboard (specifying the external platform, `external_url`, allowed domains, target sections, and monitoring policy) and generates a unique tracking link (`/track/[token]`).
2. **Enrollment & Extension Handshake:** A student opens the tracking link, identifies themselves (Student ID + Full Name + Section, or Supabase account), and is enrolled in `enrollments` without duplicates. The page verifies that the **Certie Chrome Extension** is installed via a scoped content bridge (`trackingBridge.js`).
3. **Browser Monitoring:** After the student acknowledges the monitoring disclosures, Certie starts a `monitoring_sessions` record and redirects the tab to `external_url`. While the session is `ACTIVE`, the extension's Manifest V3 background service worker logs allowed vs. off-domain URLs (`chrome.tabs.onUpdated`), tab switches (`chrome.tabs.onActivated`), window focus changes (`chrome.windows.onFocusChanged`), and window fullscreen exits in `ASSESSMENT` mode (`chrome.windows.onBoundsChanged` + window state checks).
4. **Offline-Resilient Sync:** Events are stored in `chrome.storage.local` first and batch-synced to Supabase (`sync_monitoring_events`), automatically retrying via `chrome.alarms` and `online` listeners if connectivity is interrupted.
5. **Evidence & Verification:** Upon finishing the external course, the student opens the extension's **Student Certification Portal** to submit a public badge/certificate URL and/or upload a certificate image or PDF. Instructors review and mark submissions `VERIFIED` or `REJECTED` in the dashboard.

---

## B. Main Features

### Implemented Features

| Area | Feature | Status |
|---|---|---|
| **Instructor Dashboard** | Supabase Auth (email/password) and clearly labeled Academic Demo PIN sign-in | Implemented |
| **Certification Management** | Create, publish, edit, archive, and delete external certification assignments | Implemented |
| **Platform Selection** | Cisco Networking Academy, IBM SkillsBuild, Workato Academy, and Other External Platform with automatic domain allowlists | Implemented |
| **Tracking Links** | Generate, copy, regenerate, deactivate, and reactivate unique `/track/[token]` links | Implemented |
| **Student Enrollment** | Automatic enrollment via tracking links (or section targeting) with duplicate prevention and anti-impersonation checks | Implemented |
| **Monitoring Policies** | Configurable `Course Monitoring` (logs activity without auto-terminating on ordinary tab switches) and `Assessment Monitoring` (fullscreen + configurable violation threshold + optional auto-termination) | Implemented |
| **Chrome Extension (MV3)** | Toolbar popup (`popup.html`), Student Certification Portal (`portal.html`), scoped `/track/*` bridge (`trackingBridge.js`), and background service worker (`background.js`) | Implemented |
| **Activity & Violation Logging** | Tracks visited URLs (allowed vs. off-domain), tab switches, window focus loss, fullscreen exits, and portal clipboard/DevTools shortcuts with cooldown deduplication and offline queue | Implemented |
| **Completion Evidence** | Students submit public certificate/badge URLs and/or upload PNG/JPG/WEBP/PDF files (up to 2 MB) with completion date and notes | Implemented |
| **Instructor Verification** | Separate `enrollment_status` (`ASSIGNED`, `IN_PROGRESS`, `COMPLETED`) and `verification_status` (`PENDING`, `VERIFIED`, `REJECTED`) with verification notes | Implemented |
| **Audit Trails** | Session detail view showing start/end times, duration, external URLs visited, and chronological event timeline | Implemented |

### Planned / Not Yet Implemented Features

- **Direct External Platform API / OAuth / LTI Grade Sync:** `shared/src/platforms/index.ts` defines a modular `PlatformAdapter` interface (`integrationMode: 'MANUAL_EVIDENCE'`, `supportsOAuthOrLti: false`) as an extension point for future authorized Cisco, IBM, or Workato integrations. Automatic retrieval of third-party quiz scores or module percentages is **not** available.
- **Standalone Student Web Dashboard:** Students do not have a separate web portal URL outside `/track/[token]`; their ongoing assignments, active session controls, and evidence submissions live inside the **Certie Chrome Extension** (`portal.html`).
- **Chrome Web Store Distribution:** The extension is currently distributed as an unpacked build (`extension/dist`) and ZIP archive (`release/certie-extension.zip`) via Chrome Developer Mode.
- **Mobile Browser Support:** Desktop Google Chrome only (Chrome Android/iOS are not supported).

---

## C. Technology Stack

- **Instructor Web Dashboard (`dashboard/`)**: Next.js `15.1.3` (App Router), React `19.0.0`, TypeScript `5.7.2`, Tailwind CSS `3.4.17`, Lucide React `0.469.0`
- **Chrome Extension (`extension/`)**: Google Chrome Extension **Manifest V3**, React `19.0.0`, TypeScript `5.7.2`, Vite `6.0.5`, Tailwind CSS `3.4.17`, Lucide React `0.469.0`, `@supabase/supabase-js` `2.49.1`
- **Shared Package (`shared/`)**: TypeScript domain types, policy constants, and modular external platform adapters (`@certie/shared`)
- **Backend & Database (`supabase/`)**: Supabase PostgreSQL, Row Level Security (RLS), PL/pgSQL `SECURITY DEFINER` RPC functions, Supabase Auth
- **Hosting & Tooling**: Vercel (Next.js dashboard), npm workspaces, Node.js (`node:test` test suite)

---

## D. Project Structure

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
│   ├── src/components/         # Dashboard UI components (CertificationsManager, TrackingLandingClient, etc.)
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
│   │   ├── content/            # trackingBridge.ts (scoped strictly to /track/* pages)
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
├── docs/                       # Step-by-step user and extension guides
│   ├── USER_GUIDE.md           # Complete Instructor & Student manual
│   ├── EXTENSION_GUIDE.md      # Chrome Extension installation, usage & troubleshooting
│   └── images/                 # Captured application screenshots
│
├── scripts/                    # Utility scripts (generate-icons.mjs, package-extension.mjs)
├── tests/                      # Automated checks (certie-core.test.mjs)
├── release/                    # Packaged certie-extension.zip (created by npm run zip:extension)
├── package.json                # Root workspace scripts
└── README.md
```

---

## E. Live Website Links

- **Instructor Sign-In Page:** [https://certiedashboard.vercel.app/](https://certiedashboard.vercel.app/)
- **Instructor Monitoring Dashboard:** [https://certiedashboard.vercel.app/admin](https://certiedashboard.vercel.app/admin)
- **Student Tracking Page:** `https://certiedashboard.vercel.app/track/[token]`
  - `[token]` is a **placeholder** for the unique, server-generated tracking token created by an instructor for a specific certification assignment. Opening `/track/[token]` literally without a real token will display **"Tracking Link Unavailable"**.
- **Student Dashboard / Portal:** There is **no separate student website homepage**. After enrolling through their assigned `/track/[token]` link, students view assignments, check active sessions, pause/end monitoring, and submit completion evidence inside the **Student Certification Portal** built into the **Certie Chrome Extension** (`Open Student Portal` in the extension popup).

---

## F. Installation and Local Development

### Prerequisites
1. **Node.js (v20+ recommended)** and **npm** — download from [nodejs.org](https://nodejs.org/). Verify in a terminal:
   ```bash
   node -v
   npm -v
   ```
2. **Git** — to clone the repository.
3. **Desktop Google Chrome** — required to load and test the Chrome extension.
4. **A Supabase Project** — free tier at [supabase.com](https://supabase.com/).

### Step 1: Clone the Repository and Install Dependencies

```bash
git clone <your-repository-url>
cd certie
npm install
```

### Step 2: Set Up the Supabase Database

1. Open your Supabase project → **SQL Editor**.
2. Paste and run [`supabase/schema.sql`](supabase/schema.sql) to create all 6 tables (`profiles`, `certifications`, `enrollments`, `monitoring_sessions`, `monitoring_events`, `completion_evidence`), indexes, RLS policies, and `SECURITY DEFINER` RPCs.
   - *(If upgrading an existing database created before tracking links, run [`supabase/migrations/002_external_certifications.sql`](supabase/migrations/002_external_certifications.sql) and [`supabase/migrations/003_tracking_links.sql`](supabase/migrations/003_tracking_links.sql), then ensure the RPC functions from `supabase/schema.sql` are applied.)*
3. *(Optional sample data)* Run [`supabase/seed.sql`](supabase/seed.sql) to create 3 sample published certifications (Cisco Networking Academy, IBM SkillsBuild, Workato Academy) with active tracking tokens.
4. *(For Instructor Supabase Auth)* In Supabase **Authentication → Users**, add an instructor email/password user.

### Step 3: Configure Environment Variables

Never commit `.env` or `.env.local` files or share secret keys.

**1. Instructor Dashboard (`dashboard/.env.local`):**

Copy `dashboard/.env.example` to `dashboard/.env.local`:

```bash
cp dashboard/.env.example dashboard/.env.local
```

Fill in the variables in `dashboard/.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase public `anon` key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase `service_role` key *(server-only; never expose in client code or the extension)*
- `CERTIE_AUTH_SECRET` — A long random string used to sign HTTP-only session cookies
- `NEXT_PUBLIC_ENABLE_DEMO_PIN` — `true` for academic demo PIN mode, `false` to disable PIN mode
- `CERTIE_DEMO_PIN` — Demo PIN (default `2026` in `.env.example`)

**2. Chrome Extension (`extension/.env`):**

Copy `extension/.env.example` to `extension/.env`:

```bash
cp extension/.env.example extension/.env
```

Fill in ONLY the public Supabase settings in `extension/.env`:
- `VITE_SUPABASE_URL` — Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Your Supabase public `anon` key

### Step 4: Build the Chrome Extension and Run the Dashboard

From the `certie/` root folder:

```bash
# Build the unpacked Chrome extension into extension/dist/
npm run build:extension

# Optional: create release/certie-extension.zip for sharing with students
npm run zip:extension

# Start the Next.js Instructor Dashboard locally at http://localhost:3000
npm run dev:dashboard
```

*(Other available root scripts in `package.json`: `npm run dev:extension`, `npm run build:dashboard`, and `npm run build` to build everything.)*

### Step 5: Run Type Checks and Tests

```bash
npm run typecheck
node --test tests/certie-core.test.mjs
```

---

## G. Deployment (Vercel + Supabase)

1. **Supabase Production Project:**
   - Run `supabase/schema.sql` (and optionally `supabase/seed.sql`) in your production Supabase SQL Editor.
   - Create instructor login accounts under **Authentication → Users**.
2. **Vercel Dashboard Deployment:**
   - Import the repository in **Vercel** and set the **Root Directory** to `dashboard`.
   - In Vercel **Project Settings → Environment Variables**, configure:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY` *(mark sensitive / server-only)*
     - `CERTIE_AUTH_SECRET`
     - `NEXT_PUBLIC_ENABLE_DEMO_PIN` *(recommended `false` for production; `true` only for academic demos)*
     - `CERTIE_DEMO_PIN` *(required if Demo PIN is enabled)*
   - Deploy. Your instructor dashboard will be live at `https://certiedashboard.vercel.app/admin` (or your assigned Vercel domain).
3. **Production Extension Build:**
   - Ensure `extension/.env` points to your production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - Note that `extension/public/manifest.json` already allows `https://*.vercel.app/track/*` (which covers `https://certiedashboard.vercel.app/track/*`). If you attach a custom domain to Vercel, add `https://<your-custom-domain>/track/*` to `content_scripts.matches` in `extension/public/manifest.json`.
   - Run `npm run build:extension` and `npm run zip:extension`, then share `release/certie-extension.zip` with students.

---

## H. Documentation Guides

- **[Instructor & Student User Guide (`docs/USER_GUIDE.md`)](docs/USER_GUIDE.md)** — Complete step-by-step walkthrough for instructors and students, status definitions, and privacy/security disclosures.
- **[Chrome Extension Installation & Troubleshooting Guide (`docs/EXTENSION_GUIDE.md`)](docs/EXTENSION_GUIDE.md)** — Beginner-friendly unpacked extension setup, daily usage, updates, and troubleshooting.
