# Certie: Online Certification Monitoring System

**Tagline:** *Secure. Monitor. Certify.*

Certie is a full-stack academic certification examination monitoring platform consisting of a genuine **Manifest V3 Google Chrome Extension** for students, a **Next.js App Router Instructor Dashboard**, and a centralized **Supabase PostgreSQL** backend with Row Level Security and trusted server-side grading/enforcement RPCs.

---

## Project Overview

Certie demonstrates browser-based online certification examination monitoring in an academic setting. Students install the Certie Chrome Extension, register their academic identity, review and acknowledge transparent monitoring disclosures, complete a 30-minute, 10-question certification examination in fullscreen mode, and receive immediate graded results. Potential integrity violations (tab switches, window focus loss, fullscreen exits, and restricted clipboard/shortcut attempts) are deduplicated, persisted to Supabase, and surfaced on the Instructor Dashboard with full chronological audit trails.

---

## Project Features

- **Genuine Manifest V3 Chrome Extension (`extension/`)**:
  - **Extension Popup**: Branded launchpad showing active session status, remaining countdown, violation count, **Start Certification Exam**, and **Resume Examination**.
  - **Student Examination Entry**: Validated form (Full Name, Student ID, Section, Certification track) with duplicate-active-session prevention.
  - **Pre-Examination Readiness & Disclosure**: Displays exam metadata, privacy guarantees, and 7 mandatory acknowledgements before requesting fullscreen via direct user gesture.
  - **Monitored Examination Interface**: Sticky header with live countdown timer, progress tracker, violation badge (`Violations: X / 3`), single-question view, and interactive question navigation panel.
  - **Fullscreen Monitoring**: Detects `fullscreenchange` exits, pauses the exam timer, blocks question access behind a **Fullscreen Required** overlay, and logs `FULLSCREEN_EXIT`.
  - **Tab Switching & Window Focus Monitoring**: Coordinates `chrome.tabs.onActivated`, `chrome.tabs.onUpdated`, `chrome.windows.onFocusChanged`, `document.visibilitychange`, and `window.blur`/`focus` through a centralized 2.5-second deduplication pipeline.
  - **Keyboard & Context Menu Restrictions**: Blocks right-click context menu, copy/cut/paste, and common DevTools shortcuts (`F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`).
  - **3-Violation Escalation & Automatic Termination**:
    - Violation 1: **Warning 1 of 3**
    - Violation 2: **Final Warning – 2 of 3 Violations**
    - Violation 3: Immediately locks the exam, stops the timer, grades saved answers server-side, sets status to `FLAGGED`, and navigates to results.
  - **Session Persistence & Recovery**: Uses `chrome.storage.local` + Supabase RPCs so refreshing or reloading restores timer state, answers, violations, and prevents finalized (`COMPLETED`, `FLAGGED`, `TIMED_OUT`) sessions from reopening.
  - **Examination Results Page**: Status-specific summary (`COMPLETED`, `FLAGGED`, `TIMED_OUT`) with score, breakdown, duration, and recorded monitoring events.
- **Instructor Dashboard (`dashboard/`)**:
  - **Authentication**: Supports Supabase Auth (email/password) and a clearly labeled **Academic Demo PIN Mode** backed by signed HTTP-only cookies.
  - **Live Summary Metrics**: Total Attempts, Clean Attempts, Flagged / Terminated Attempts, and Total Recorded Violations calculated directly from PostgreSQL.
  - **Searchable & Filterable Monitoring Table**: Search by Student Name or ID; filter by Section, Certification, and Status; sort by Date or Violation Count; paginated results.
  - **Session Detail & Chronological Audit Trail**: Displays student, certification, and session metadata alongside a timestamped sequence timeline and per-question answer breakdown.
- **Centralized Supabase Backend (`supabase/`)**:
  - Normalized PostgreSQL schema (`students`, `certifications`, `questions`, `question_options`, `question_answer_keys`, `exam_sessions`, `exam_answers`, `violation_logs`).
  - Answer keys isolated from `anon` clients; grading, violation counting, and 3-strike termination executed atomically inside `SECURITY DEFINER` RPCs.

---

## Technologies Used

- **Chrome Extension**: Chrome Extension Manifest V3, React 19, TypeScript, Vite, Tailwind CSS, Lucide React, `@supabase/supabase-js`
- **Instructor Dashboard**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide React
- **Backend & Database**: Supabase, Supabase PostgreSQL, Row Level Security (RLS), PL/pgSQL RPCs, Supabase Auth
- **Tooling**: Node.js, npm workspaces, Git

---

## Monorepo Structure

```text
certie/
├── extension/        # Chrome Extension Manifest V3 (Vite + React + TS)
├── dashboard/        # Instructor Dashboard (Next.js App Router + TS)
├── shared/           # Shared TypeScript types & monitoring constants
├── supabase/         # PostgreSQL schema, migrations, and 50-question seed
├── scripts/          # Icon generator & distribution ZIP packager
├── tests/            # Automated verification & branding checks
└── release/          # Distribution-ready certie-extension.zip
```

---

## Prerequisites

- **Node.js** v20+ and **npm** v10+ (for development and building)
- **Google Chrome** (for installing and testing the extension; end-users loading the ZIP do **not** need Node.js)
- A **Supabase** project (free tier works)
- A **Vercel** account (optional, for deploying the Instructor Dashboard online)

---

## Installation

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd certie
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Supabase

1. Open your Supabase project's **SQL Editor**.
2. Execute [`supabase/schema.sql`](supabase/schema.sql) to create all tables, indexes, RLS policies, and trusted RPC functions.
3. Execute [`supabase/seed.sql`](supabase/seed.sql) to populate all 5 certification tracks (10 real questions each = 50 total questions with answer keys):
   - *Cybersecurity Fundamentals*
   - *Networking Fundamentals*
   - *Information Technology Essentials*
   - *Computer Hardware and Troubleshooting*
   - *Database Management Fundamentals*
4. *(Optional for Supabase Auth)* In **Authentication → Users**, create an instructor email/password account.

### 4. Configure Environment Variables

**Extension (`extension/.env`):**

```bash
cp extension/.env.example extension/.env
```

Edit `extension/.env` with your Supabase project URL and **anon** key (never place `SUPABASE_SERVICE_ROLE_KEY` in the extension):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

**Instructor Dashboard (`dashboard/.env.local`):**

```bash
cp dashboard/.env.example dashboard/.env.local
```

Edit `dashboard/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
CERTIE_AUTH_SECRET=replace-with-a-random-32-char-secret
NEXT_PUBLIC_ENABLE_DEMO_PIN=true
CERTIE_DEMO_PIN=2026
```

### 5. Run the Instructor Dashboard Locally

```bash
npm run dev:dashboard
```

Open `http://localhost:3000`.

### 6. Build the Chrome Extension & Distribution ZIP

```bash
npm run build:extension
npm run zip:extension
```

- Unpacked build output: `extension/dist/`
- Distribution ZIP: `release/certie-extension.zip`

---

## Chrome Extension Installation (Manual / Load Unpacked)

Instructors and evaluators do **not** need Node.js to install the built extension:

1. Download and extract `release/certie-extension.zip` (or build locally into `extension/dist/`).
2. Open Google Chrome.
3. Navigate to `chrome://extensions`.
4. Enable **Developer mode** (toggle in the top-right corner).
5. Click **Load unpacked**.
6. Select the extracted folder (or `certie/extension/dist`).
7. Pin **Certie** from the Chrome Extensions toolbar puzzle icon.
8. Click the **Certie** icon and select **Start Certification Exam**.

---

## Student Testing Walkthrough

1. Click the pinned **Certie** icon in Chrome and click **Start Certification Exam**.
2. On the **Student Examination Entry** page, test submitting blank fields to verify inline validation errors.
3. Enter a valid **Full Name**, **Student ID** (e.g., `2026-00142`), **Section** (e.g., `BSIT-3A`), and select a certification track. Click **Continue to Readiness Check**.
4. Review the **Browser Monitoring Disclosure** and check all 7 acknowledgement statements.
5. Click **Enter Fullscreen & Start Exam** to enter fullscreen and begin the 30-minute countdown.
6. Answer several questions and verify **Previous**, **Next**, and the **Question Navigation** panel update progress indicators.
7. **Test Tab-Switch Detection**: Open or switch to another Chrome tab, then return to the exam tab (or click **Resume Examination** in the Certie popup). Observe **Warning 1 of 3**.
8. **Test Fullscreen Exit Detection**: Press `Esc` to exit fullscreen. Observe that the exam pauses behind **Fullscreen Required** and records **Final Warning – 2 of 3 Violations**. Click **Re-enter Fullscreen to Continue**.
9. **Test Refresh Persistence**: Reload the exam tab (`Ctrl+R` / refresh button) — answers, violation count, and remaining time persist.
10. **Test 3-Violation Automatic Termination**: Trigger one more violation (e.g., switch tabs or press `Ctrl+C`). At **3 / 3**, the exam immediately locks, grades saved answers, sets status to `FLAGGED`, and displays the **Examination Automatically Terminated** result page. Refreshing cannot reopen the exam.
11. Start a fresh session with a new Student ID, answer all 10 questions cleanly, click **Finish & Submit**, confirm submission, and review the **Examination Submitted Successfully** result page.

---

## Administrator Testing Walkthrough

1. Open the Instructor Dashboard (`http://localhost:3000` or your Vercel deployment URL).
2. Sign in using either **Supabase Auth** (email/password) or **Demo PIN Mode** (default PIN `2026`).
3. Verify the 4 summary metric cards (**Total Attempts**, **Clean Attempts**, **Flagged / Terminated**, **Recorded Violations**) reflect live database records.
4. Use the search box to find a student by name or Student ID, and filter by **Section**, **Certification**, or **Status** (`COMPLETED`, `FLAGGED`, `TIMED_OUT`).
5. Click **View Details** on a `FLAGGED` session to inspect student/certification details, session summary, submitted answers, and the **Chronological Audit Trail**.
6. Visit **Certifications** in the sidebar to view per-certification attempt counts and averages.

---

## Deployment

### Supabase Production Setup

1. Create a production Supabase project and run `supabase/schema.sql` and `supabase/seed.sql`.
2. Create instructor accounts in **Authentication → Users**.
3. Rebuild the extension with production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then run `npm run zip:extension`.

### Vercel Deployment (Instructor Dashboard)

1. Push the repository to GitHub.
2. Import the project in **Vercel** and set the **Root Directory** to `dashboard`.
3. Configure Environment Variables in Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(Server-only)*
   - `CERTIE_AUTH_SECRET` *(Long random secret)*
   - `NEXT_PUBLIC_ENABLE_DEMO_PIN=false` *(Recommended for production; set `true` only for academic demos)*
   - `CERTIE_DEMO_PIN` *(If Demo PIN is enabled)*
4. Deploy. Ensure your build command works cleanly with the monorepo (`npm run build` inside `dashboard` or workspace root).

---

## Browser Limitations & Security Architecture

Certie is an academic browser-based monitoring system, **not** an operating-system lockdown or proctoring kernel driver. It is important to understand what is enforced on the server versus what is subject to browser/OS constraints:

### Server-Enforced Protections (Trusted)
- **Hidden Answer Keys**: Correct option IDs live in `question_answer_keys` with RLS denying `anon` and `authenticated` reads.
- **Trusted Grading**: Scores and `is_correct` flags are calculated strictly inside PostgreSQL `SECURITY DEFINER` RPCs (`_grade_exam_session`).
- **Violation Cap & Finalization Lock**: `record_exam_violation` and `finalize_exam_session` atomically enforce the 3-violation `FLAGGED` transition and reject edits or reopenings once finalized.
- **Service Role Isolation**: `SUPABASE_SERVICE_ROLE_KEY` exists only in the Next.js server environment and is never shipped in the Chrome extension or browser bundle.

### Client-Side Browser Limitations (Disclosed)
- **OS-Level Shortcuts**: Browsers and Manifest V3 extensions cannot intercept OS-level task switching such as `Alt+Tab`, `Win+Tab`, `Cmd+Tab`, or system-wide virtual desktops. Certie detects these indirectly via `chrome.windows.onFocusChanged` and `window.blur` when Chrome loses focus.
- **Developer Tools**: Pressing `F12` or `Ctrl+Shift+I` inside the exam page is intercepted where permitted, and opening DevTools from Chrome's top-right menu (`⋮ → More Tools → Developer Tools`) cannot be disabled by a web page or MV3 extension.
- **Physical Environment & External Devices**: Certie intentionally does **not** use webcam, microphone, or screen-recording APIs, and cannot observe secondary devices or physical notes.
- **Network / Client Tampering**: A determined user with local OS privileges could inspect extension traffic or disable Developer Mode extensions; therefore, Certie combines client event telemetry with server-side grading, answer-key isolation, and immutable session finalization.
