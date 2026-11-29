# Certie: External Certification Monitoring System

**Tagline:** *Secure. Monitor. Certify.*

Certie is a full-stack **External Certification Monitoring System** built for academic environments. Instructors assign external courses and certifications from platforms such as **Cisco Networking Academy**, **IBM SkillsBuild**, **Workato Academy**, and other partner learning sites. Students open their assigned courses through the **Certie Manifest V3 Chrome Extension**, complete monitored learning or assessment sessions, and submit completion evidence (public badge URLs or certificate files) for instructor verification in the **Next.js Instructor Dashboard**.

Certie does **not** host third-party course questions, scrape protected external portals, or bypass platform authentication.

---

## Key Features

### 1. Instructor Dashboard (`dashboard/`)
- **Certification Management (`/admin/certifications`)**:
  - Create, publish, edit, archive, and delete external certification assignments.
  - Generate, copy, regenerate, or deactivate unique **Student Tracking Links** (`/track/[token]`) bound to each assignment's `external_url`.
  - View total enrolled students and live enrollment status breakdown (`Assigned`, `In Progress`, `Course Completed`) per assignment.
  - Select external platform (`CISCO_NETACAD`, `IBM_SKILLSBUILD`, `WORKATO_ACADEMY`, `OTHER`), course URL, allowed domains, deadlines, and target sections or individual students.
  - Configure monitoring policies (**Course Monitoring** vs **Assessment Monitoring**), violation thresholds, and optional auto-termination.
- **Student Monitoring Overview (`/admin`)**:
  - Live summary cards (Enrollments, Active Sessions, Flagged Sessions, Pending Verifications, Verified Completions, Violations).
  - Searchable and filterable table showing Student Name & ID, Assigned Certification & Platform, **Enrollment Status** (kept separate from verification), **Monitoring Session Status**, Total Monitored Time, Violations, and **Completion Evidence Status**.
- **Session Details & Audit Trail (`/admin/sessions/[id]`)**:
  - Session start/end timestamps, duration, policy snapshot, external URLs visited (flagged as Allowed Domain vs Off-Domain), tab switches, fullscreen exits, restricted-action attempts, and chronological event timeline.
- **Completion Verification (`/admin/evidence`)**:
  - Review student-submitted public certificate/badge URLs and uploaded certificate images or PDFs.
  - Mark evidence as **Verified** or **Rejected** with instructor verification notes while keeping `enrollment_status` (`COMPLETED`) distinct from `verification_status` (`PENDING` / `VERIFIED` / `REJECTED`).

### 2. Student Portal, Tracking Links & Chrome Extension (`extension/`)
- **Tracking-Link Landing Page (`/track/[token]`)**:
  - Students open an instructor-generated tracking link, verify their identity (Student ID + Section or Supabase Account), and are automatically enrolled in `enrollments` without duplicates.
  - Verifies that the Certie Chrome Extension is installed and communicating via a scoped `/track/*` content bridge (`trackingBridge.ts`); if missing, displays step-by-step manual installation instructions without silent installation.
  - Requires readiness acknowledgement, initializes or resumes a `monitoring_sessions` record, notifies the extension, and redirects directly to the assignment's `external_url`.
- **Student Identification**: Identify with Student ID, Full Name, and Section to automatically load section-assigned certifications.
- **Assigned Certifications View**: View external platform badges, deadlines, monitoring policy rules, enrollment status, and verification feedback.
- **Pre-Session Readiness Check**: Transparent disclosure of monitored browser activity and platform limitations before launching the course.
- **Course Launch & Browser Monitoring**:
  - Opens the external course URL in a monitored Chrome tab.
  - Tracks allowed vs off-domain URLs visited, tab switches, browser window focus loss, and window fullscreen exits (when Assessment Monitoring is enabled).
  - Supports **Course Monitoring** (logs browser activity without auto-terminating for ordinary tab switches) and **Assessment Monitoring** (stricter violation tracking with configurable threshold).
  - **Offline-Resilient Event Queue**: Buffers monitoring events in `chrome.storage.local` and syncs automatically via `chrome.alarms` and `online` listeners so internet interruptions do not lose events.
- **Completion Evidence Submission**: Submit a public certificate/badge URL and/or upload a certificate image or PDF (max 2 MB) plus completion date and notes.

### 3. Modular External Platform Architecture (`shared/src/platforms/`)
- Platform adapters for `CISCO_NETACAD`, `IBM_SKILLSBUILD`, `WORKATO_ACADEMY`, and `OTHER` manage default allowed domains and URL validation today, and provide clean extension points for future authorized OAuth/LTI/API integrations.

---

## Technologies Used

- **Chrome Extension**: Chrome Extension Manifest V3, React 19, TypeScript, Vite, Tailwind CSS, Lucide React, `@supabase/supabase-js`
- **Instructor Dashboard**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React
- **Backend & Database**: Supabase PostgreSQL, Row Level Security (RLS), PL/pgSQL `SECURITY DEFINER` RPCs, Supabase Auth + Academic Demo PIN mode
- **Shared Package**: `@certie/shared` TypeScript types, policy constants, and platform adapters

---

## Installation & Setup

### Prerequisites
- Node.js v20+ and npm v10+ (for development and building)
- Google Chrome (for loading the extension; end users loading the built ZIP do **not** need Node.js)
- A Supabase project

### 1. Install Workspace Dependencies

```bash
cd certie
npm install
```

### 2. Initialize Supabase Database

1. Open your Supabase project's **SQL Editor**.
2. Run [`supabase/schema.sql`](supabase/schema.sql) *(if upgrading from the legacy v1 schema, run [`supabase/migrations/002_external_certifications.sql`](supabase/migrations/002_external_certifications.sql) and then ensure the RPCs from `supabase/schema.sql` are applied)*.
3. Run [`supabase/seed.sql`](supabase/seed.sql) to populate 3 ready-to-test external certification assignments (Cisco Networking Academy, IBM SkillsBuild, Workato Academy).

### 3. Configure Environment Variables

**Extension (`extension/.env`):**

```bash
cp extension/.env.example extension/.env
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never put `SUPABASE_SERVICE_ROLE_KEY` in the extension).

**Instructor Dashboard (`dashboard/.env.local`):**

```bash
cp dashboard/.env.example dashboard/.env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CERTIE_AUTH_SECRET`, and optionally `NEXT_PUBLIC_ENABLE_DEMO_PIN=true` / `CERTIE_DEMO_PIN=2026`.

### 4. Build Extension, Package ZIP & Run Dashboard

```bash
npm run build:extension
npm run zip:extension
npm run dev:dashboard
```

- Unpacked Chrome extension folder: `certie/extension/dist`
- Distribution ZIP: `certie/release/certie-extension.zip`
- Instructor Dashboard: `http://localhost:3000`

---

## Loading the Chrome Extension

1. Open Google Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select `certie/extension/dist` (or extract `release/certie-extension.zip` and select the extracted folder).
4. Pin **Certie** from the Chrome Extensions toolbar and click **Open Student Portal**.

---

## Verification & Testing

Run workspace typechecks, production builds, ZIP packaging, and automated tests:

```bash
npm run typecheck
npm run build:extension
npm run zip:extension
npm run build:dashboard
node --test tests/certie-core.test.mjs
```

---

## Browser & Platform Limitations

- **Third-Party Course Progress & Scores**: Without an authorized platform API/LTI integration, Certie does **not** scrape or read internal lesson progress, quiz scores, or private grades inside Cisco, IBM, Workato, or other external websites. Students submit public certificate/badge URLs or uploaded evidence for instructor verification.
- **OS-Level Task Switching**: Chrome Manifest V3 cannot block `Alt+Tab`, `Win+Tab`, or OS-level application switches; Certie detects browser focus loss via `chrome.windows.onFocusChanged`.
- **Developer Tools**: Chrome's built-in browser menu Developer Tools cannot be disabled globally on external sites; Assessment Monitoring focuses on URL allowlists, tab/window tracking, and window fullscreen state (`chrome.windows.onBoundsChanged`).
