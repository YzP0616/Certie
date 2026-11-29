# Certie — Complete Instructor & Student User Guide

Welcome to **Certie: Online Certification Monitoring System** (*Secure. Monitor. Certify.*). This manual provides step-by-step instructions for both **Instructors** and **Students**.

---

## Table of Contents

- [Part 1: Instructor User Guide](#part-1-instructor-user-guide)
  - [1. Open the Instructor Website & Sign In](#1-open-the-instructor-website--sign-in)
  - [2. Explore the Instructor Console](#2-explore-the-instructor-console)
  - [3. Create a New Certification Assignment](#3-create-a-new-certification-assignment)
  - [4. Generate, Copy, Regenerate, or Deactivate a Tracking Link](#4-generate-copy-regenerate-or-deactivate-a-tracking-link)
  - [5. Monitor Student Enrollments & Sessions](#5-monitor-student-enrollments--sessions)
  - [6. Review Flagged Activities & Chronological Event Timelines](#6-review-flagged-activities--chronological-event-timelines)
  - [7. Review & Verify or Reject Completion Evidence](#7-review--verify-or-reject-completion-evidence)
  - [8. Understanding Dashboard Status Badges](#8-understanding-dashboard-status-badges)
- [Part 2: Student User Guide](#part-2-student-user-guide)
  - [Step 1: Receive the Tracking Link](#step-1-receive-the-tracking-link)
  - [Step 2: Open the Student Tracking Page](#step-2-open-the-student-tracking-page)
  - [Step 3: Enroll in the Certification](#step-3-enroll-in-the-certification)
  - [Step 4: Read the Monitoring Disclosure](#step-4-read-the-monitoring-disclosure)
  - [Step 5: Install the Certie Chrome Extension](#step-5-install-the-certie-chrome-extension)
  - [Step 6: Check Extension Readiness](#step-6-check-extension-readiness)
  - [Step 7: Start Monitoring](#step-7-start-monitoring)
  - [Step 8: Access the External Course](#step-8-access-the-external-course)
  - [Step 9: Complete the Course and Assessment](#step-9-complete-the-course-and-assessment)
  - [Step 10: Submit Completion Evidence](#step-10-submit-completion-evidence)
  - [Step 11: Check Verification Status](#step-11-check-verification-status)
  - [Student Troubleshooting](#student-troubleshooting)
- [Part 3: Security, Privacy, and Monitoring Limitations](#part-3-security-privacy-and-monitoring-limitations)

---

## Part 1: Instructor User Guide

### 1. Open the Instructor Website & Sign In

1. Open your browser and go to the Instructor Website:
   - Production: **`https://certiedashboard.vercel.app/`** (or directly **`https://certiedashboard.vercel.app/admin`**)
   - Local development: **`http://localhost:3000/`**
2. On the **Instructor Sign In** card, choose one of the two implemented authentication tabs:
   - **Supabase Auth (Recommended):**
     1. Enter your **Instructor Email** and **Password** (created in your Supabase project under Authentication → Users).
     2. Click **Sign In with Supabase Auth**.
   - **Demo PIN Mode (Academic Demonstration Only):**
     1. If enabled (`NEXT_PUBLIC_ENABLE_DEMO_PIN=true`), click the **Demo PIN Mode** tab.
     2. Enter the **Demonstration PIN** (default `2026` in `.env.example`, or your configured `CERTIE_DEMO_PIN`).
     3. Click **Enter Academic Demo Dashboard**.
3. Upon successful sign-in, Certie sets a secure HTTP-only session cookie and redirects you to **`/admin`**.

> *[Screenshot Placeholder: Instructor Sign-In Page (`/`) showing Supabase Auth and Demo PIN tabs]*

---

### 2. Explore the Instructor Console

Once signed in, the left sidebar provides three main sections:
- **Student Monitoring (`/admin`)** — Live summary metrics and a searchable table of all student enrollments, active/past sessions, violations, and evidence statuses.
- **Certifications (`/admin/certifications`)** — Create, publish, edit, archive, or delete external certification assignments, manage tracking links, and view enrolled student rosters.
- **Completion Verification (`/admin/evidence`)** — Filterable queue (`All`, `Pending`, `Verified`, `Rejected`) for inspecting submitted certificate URLs and uploaded files.
- **Sign Out** — Located at the bottom of the sidebar to end your instructor session.

---

### 3. Create a New Certification Assignment

1. In the left sidebar, click **Certifications** (`/admin/certifications`).
2. Click the blue **New Certification Assignment** button in the top-right corner.
3. Fill in the modal form:
   - **Certification Title \*** — e.g., `Introduction to Cybersecurity (Cisco)`.
   - **External Learning Platform \*** — Choose `Cisco Networking Academy`, `IBM SkillsBuild`, `Workato Academy`, or `Other External Platform`. Changing this automatically pre-fills **Allowed Domains** with known platform domains (e.g., `netacad.com, skillsforall.com, credly.com`).
   - **Description \*** — Explain the course objectives and what students should submit upon completion.
   - **External Course URL \*** — Paste the full `https://...` URL of the external course (for example, `https://www.netacad.com/courses/introduction-to-cybersecurity`).
   - **Allowed Domains** — Comma-separated domain list where students are permitted to navigate during the session without triggering an `Off-Domain Navigation` flag.
   - **Monitoring Policy** — Choose:
     - **Course Monitoring**: Logs visited URLs, tab switches, and window focus for instructor review **without** auto-terminating sessions for ordinary tab switches.
     - **Assessment Monitoring**: Enforces stricter violation rules (including browser window fullscreen on launch) and exposes the auto-terminate option.
   - **Violation Threshold** — Number of violations (`1` to `50`, default `10` for Course, `3` for Assessment).
   - **Auto-Terminate Checkbox** *(appears when `Assessment Monitoring` is selected)* — Check to automatically terminate and mark a session `FLAGGED` when the violation threshold is reached.
   - **Status** — Choose `Published` (visible/active for students), `Draft`, or `Archived`.
   - **Assign Sections** — Comma-separated section codes (e.g., `BSIT-3A, BSCS-3A`) or `ALL`. Any existing or newly identified student in those sections is automatically enrolled.
   - **Deadline (Optional)** — Choose a target completion date.
   - **Also Assign Individual Students (Optional)** — Check any already-registered students to enroll immediately.
   - **Generate a unique student tracking link immediately upon creation** — Keep checked to create an active tracking link right away.
4. Click **Create Assignment**.
5. **What happens next:** Certie saves the assignment in Supabase `certifications`, automatically creates `ASSIGNED` rows in `enrollments` for matching students/sections, generates a secure `tracking_token` if selected, and displays the new card on `/admin/certifications`.

> *[Screenshot Placeholder: Create Certification Assignment Modal on `/admin/certifications`]*

*(To update an existing assignment later, click **Edit**, **Publish**, **Archive**, or **Delete** at the bottom of its card.)*

---

### 4. Generate, Copy, Regenerate, or Deactivate a Tracking Link

On any certification card in **Certifications** (`/admin/certifications`), look at the **Student Tracking Link** box:
1. **Generate:** If no link exists yet, click **Generate Tracking Link**. Certie generates a 24-byte random token and activates `https://certiedashboard.vercel.app/track/<token>` (or `http://localhost:3000/track/<token>` locally).
2. **Copy & Distribute:** Click **Copy** (it changes briefly to **Copied**). Paste this link into Google Classroom, Canvas, Microsoft Teams, or email for your students.
3. **Regenerate:** Click **Regenerate** to create a brand-new token and immediately invalidate the old link (helpful if a link leaked).
4. **Deactivate / Reactivate:** Click **Deactivate** to temporarily pause new enrollments/launches via that link (`Active` badge switches to `Deactivated`), or **Reactivate** to re-enable it.

> *[Screenshot Placeholder: Certification Card showing Student Tracking Link, Copy/Regenerate/Deactivate controls, and Enrollment Status Breakdown]*

---

### 5. Monitor Student Enrollments & Sessions

1. On **Certifications** (`/admin/certifications`), each card shows total enrolled count, status pills (`Assigned`, `In Progress`, `Completed`), and a **View Students (N)** button to expand the student roster for that assignment.
2. On **Student Monitoring** (`/admin`), inspect the 6 live summary cards at the top:
   - **Enrollments** — Total student-certification enrollments.
   - **Active Sessions** — Currently `ACTIVE` or `PAUSED` monitoring sessions.
   - **Flagged** — Sessions marked `FLAGGED`.
   - **Pending Review** — Submitted completion evidence awaiting instructor review.
   - **Verified** — Completion evidence marked `VERIFIED`.
   - **Violations** — Sum of recorded integrity violations across sessions.
3. Use the filter bar to narrow down records:
   - Search by **student name or ID**.
   - Filter by **Section**, **Certification**, **Course Status** (`Assigned`, `In Progress`, `Course Completed`), or **Verification State** (`Pending Review`, `Verified`, `Rejected`, `Not Submitted`).
   - Check **Only show enrollments with violations** to immediately isolate students with recorded violations (even in `Course Monitoring` mode).
4. Click **Refresh Records** to pull the latest telemetry from Supabase.

> *[Screenshot Placeholder: Student Monitoring Overview Table on `/admin`]*

---

### 6. Review Flagged Activities & Chronological Event Timelines

1. In the **Student Monitoring** table (`/admin`), click **Session** in the **Actions** column for any student who has started a monitoring session.
2. On the **Monitoring Session Audit** page (`/admin/sessions/[id]`), review:
   - **Student Information** (Full Name, Student ID, Section), **External Certification** (Title, Platform, Policy), and **Session Telemetry** (Duration, Violations, Start Time, End Time).
   - **External URLs Visited** — Every recorded URL visited during the session, labeled green (**Allowed Domain**) or amber (**Off-Domain URL**, such as external search or AI tools).
   - **Chronological Event Timeline** — Timestamped sequence of `Session Started`, `Allowed Course Domain`, `Off-Domain Navigation`, `Tab Switch`, `Window Focus Lost`, `Fullscreen Exited`, `Restricted Shortcut`, and `Session Ended` events, with red markers for policy violations.

> *[Screenshot Placeholder: Monitoring Session Audit (`/admin/sessions/[id]`) showing External URLs Visited and Chronological Event Timeline]*

---

### 7. Review & Verify or Reject Completion Evidence

Instructors can verify evidence either directly at the bottom of a **Monitoring Session Audit** page (`/admin/sessions/[id]`) or in the dedicated **Completion Verification** queue (`/admin/evidence`):

1. Click **Completion Verification** in the left sidebar (or **Review** on a row in `/admin`).
2. Filter by **All**, **Pending**, **Verified**, or **Rejected**.
3. For each submission, inspect:
   - The **Public Certificate / Badge URL** (click to open and verify on Credly, Cisco, IBM, Workato, etc.).
   - The attached **Certificate Image or PDF** (images preview inline; click **Download** to inspect PDFs or full-resolution files).
   - Any **Student Notes** and completion date.
4. Type optional **Instructor Verification Notes** (e.g., *"Verified Credly badge ID #12345"* or *"Screenshot cropped — please upload full PDF with your name"*).
5. Click **Mark as Verified** or **Reject Evidence**.
6. **What happens next:** Certie updates `completion_evidence.verification_status` (`VERIFIED` or `REJECTED`), records `verified_at`, and displays your note to the student inside the Certie Chrome Extension.

> *[Screenshot Placeholder: Completion Evidence Review Card showing Certificate Preview, Verification Notes, Reject Evidence, and Mark as Verified buttons]*

---

### 8. Understanding Dashboard Status Badges

Certie intentionally keeps **Course Enrollment**, **Monitoring Session**, and **Certificate Verification** statuses separate so completing a course or ending monitoring does not imply instructor approval:

| Category | Status Badge | Meaning |
|---|---|---|
| **Enrollment Status** | `Assigned` | Student is enrolled, but has not started a monitored session yet. |
| | `In Progress` | Student has started at least one monitoring session for the course. |
| | `Course Completed` | Student submitted completion evidence (`submit_completion_evidence`). |
| **Session Status** | `Ready` | Session initialized, not yet started. |
| | `Active` | Browser monitoring is currently running. |
| | `Paused` | Student temporarily paused the monitoring session. |
| | `Ended` | Student ended the monitoring session normally. |
| | `Flagged` | Assessment Monitoring session auto-terminated after reaching the violation threshold. |
| **Verification Status** | `Pending Review` | Student submitted evidence; instructor has not reviewed it yet. |
| | `Verified` | Instructor verified the certificate/badge as authentic. |
| | `Rejected` | Instructor rejected the evidence (student can submit updated evidence). |

---

## Part 2: Student User Guide

> **Where is the Student Dashboard?**
> Certie does **not** have a separate student website homepage. Instead, you start through your instructor's unique **Tracking Link** (`https://certiedashboard.vercel.app/track/[token]`) and manage your ongoing courses, active monitoring sessions, and certificate submissions inside the **Student Certification Portal** built into the **Certie Chrome Extension**.

### Step 1: Receive the Tracking Link
Your instructor will share a unique Certie tracking link for your assigned certification (for example, in Google Classroom, Canvas, or class chat). It looks like:
`https://certiedashboard.vercel.app/track/<unique-token>`
*(Locally during testing: `http://localhost:3000/track/<unique-token>`.)*

### Step 2: Open the Student Tracking Page
Open the tracking link in **desktop Google Chrome**. Certie validates the link on the server and displays the assignment title, external platform (Cisco, IBM SkillsBuild, Workato Academy, etc.), monitoring policy, deadline, and approved domains.
*(If you see "Tracking Link Unavailable", the link was deactivated or mistyped—contact your instructor.)*

> *[Screenshot Placeholder: Student Tracking Landing Page (`/track/[token]`) Assignment Card]*

### Step 3: Enroll in the Certification
Under **Step 1: Student Identification & Enrollment**:
1. Choose **Student ID & Section** (default) or **Account Sign-In** (if your instructor gave you a Supabase student login).
2. For **Student ID & Section**, enter:
   - **Full Name** (e.g., `Juan Dela Cruz`)
   - **Student ID** (e.g., `2026-00142`)
   - **Section** (e.g., `BSIT-3A`)
3. Click **Verify Identity & Enroll**.
4. **What happens next:** Certie creates or verifies your profile and automatically enrolls you in the assignment (preventing duplicate enrollments if you open the link again). You will see a green **Enrolled** badge.

### Step 4: Read the Monitoring Disclosure
Scroll to **Step 3: Monitoring Disclosure & Readiness Acknowledgment** and carefully read the active policy:
- **Course Monitoring:** Logs your visited URLs, tab switches, and focus events for time-on-task and instructor review without auto-terminating your session for ordinary tab switches. Off-domain visits (like opening external search or AI tools) are flagged for your instructor.
- **Assessment Monitoring:** Places Chrome into fullscreen on launch and treats tab switches, off-domain visits, window focus loss, and fullscreen exits as violations up to the configured threshold.

Check all **6 Required Acknowledgments** confirming you understand what Certie monitors and that Certie does not read private third-party grades.

### Step 5: Install the Certie Chrome Extension
If you have not installed the Certie Chrome Extension yet, follow the step-by-step instructions in the **[Chrome Extension Installation Guide (EXTENSION_GUIDE.md)](EXTENSION_GUIDE.md)**.

### Step 6: Check Extension Readiness
Look at **Step 2: Certie Chrome Extension Check** on the tracking page:
- If you see a green box saying **Certie Chrome Extension Connected (v2.0.0)**, you are ready!
- If you see **Certie Chrome Extension Not Detected**, install or enable the extension in `chrome://extensions`, then click **Re-check Extension**.

### Step 7: Start Monitoring
Once you are enrolled, the extension shows **Connected**, and all 6 acknowledgments are checked, click the blue **Start Monitoring & Continue to External Course** button.

### Step 8: Access the External Course
Certie starts your monitoring session in the database, sends the session details to the Certie Chrome Extension, switches to fullscreen if **Assessment Monitoring** is enabled, and redirects your Chrome tab directly to the external platform's `external_url` (Cisco, IBM SkillsBuild, Workato Academy, etc.).

### Step 9: Complete the Course and Assessment
1. Sign in to the external platform (e.g., your Cisco NetAcad or IBM SkillsBuild account) and work through the lessons or assessment.
2. **What Certie monitors while active:** Visited URLs/domains on the course tab, switching to non-approved tabs, browser window focus loss, and fullscreen exits (in Assessment mode).
3. **What Certie does NOT do:** Certie does not read your third-party account password, private course progress, or internal quiz answers/grades.
4. You can click the pinned **Certie** icon in Chrome's top-right toolbar at any time to view your live monitored timer, violation count, sync status, **Course Tab**, **Portal**, or **End Monitoring Session**.

![Certie Chrome Extension Popup](images/extension-popup.png)

5. If you finish for the day or complete the course, click **End Monitoring Session** (or **Pause Session** inside the **Student Certification Portal**) so monitoring stops.

### Step 10: Submit Completion Evidence
After earning your certificate or badge on the external platform:
1. Click the **Certie** icon in the Chrome toolbar and click **Open Student Portal** (or **Portal**).
2. If prompted on first use, identify yourself with your exact **Full Name**, **Student ID**, and **Section** (your assigned courses will load).
3. Find your certification card and click **Submit Evidence** (or **Update Evidence**).
4. In the **Completion Evidence Submission** modal:
   - Paste your **Public Certificate or Badge URL** (for example, a Credly badge link) **and/or**
   - Upload your **Certificate Image or PDF** (`PNG`, `JPG`, `WEBP`, or `PDF`, maximum **2 MB**).
   - Confirm the **Completion Date** and add optional **Completion Notes**.
5. Click **Submit Completion Evidence**.
6. **What happens next:** Your enrollment badge updates to **Course Completed**, and your evidence enters **Pending Review** for your instructor.

> *[Screenshot Placeholder: Completion Evidence Submission Modal inside the Extension's Student Certification Portal]*

### Step 11: Check Verification Status
Reopen **Open Student Portal** from the Certie extension popup and click **Refresh** on **Assigned External Certifications**. On your certification card you will see:
- **Enrollment Status** (e.g., `Course Completed`)
- **Verification Status** (`Pending Review`, `Verified`, or `Rejected`)
- Any **Instructor Note** explaining approval or why resubmission is needed (click **Update Evidence** if rejected).

### Student Troubleshooting
- **"Student ID is already registered under a different name":** Make sure you enter the exact Full Name you used the first time, or use **Account Sign-In** if your ID is linked to an email account.
- **Extension says "Queued offline":** Your internet connection dropped temporarily. Keep the extension installed—Certie queues events in `chrome.storage.local` and syncs automatically every minute or as soon as you reconnect (you can also click **Sync now** in the popup).
- **For extension installation/detection issues:** See [EXTENSION_GUIDE.md — Troubleshooting](EXTENSION_GUIDE.md#f-troubleshooting).

---

## Part 3: Security, Privacy, and Monitoring Limitations

### What Information Is Collected
- **Identity:** Student ID, Full Name, Section, and optional email.
- **Session Telemetry (Only During `ACTIVE` Sessions):** Session start/end timestamps, elapsed monitored seconds, URLs visited, tab-switch events, browser window focus events, fullscreen exits (in Assessment mode), and portal copy/paste/shortcut attempts.
- **Evidence:** Public certificate URLs, uploaded certificate files (PNG/JPG/WEBP/PDF <= 2 MB), completion dates, and notes.

### What Is NOT Collected
Certie does **not** record webcam video, microphone audio, continuous screen recordings, keystrokes inside third-party platforms, personal passwords, or browsing history outside active sessions.

### How Data Is Stored & Protected
- All data is stored in **Supabase PostgreSQL** with **Row Level Security (RLS)** enabled on `profiles`, `certifications`, `enrollments`, `monitoring_sessions`, `monitoring_events`, and `completion_evidence`.
- `SUPABASE_SERVICE_ROLE_KEY` is kept strictly on the Next.js server and is **never** included in the Chrome extension or browser bundles.
- Tracking tokens are validated server-side, and students receive an HMAC-signed HTTP-only cookie after enrollment to prevent impersonation or modifying destination URLs.

### Technical Limitations of Browser Monitoring
- **Browser Monitoring ≠ Proof of Completion:** Keeping a course tab open or recording zero violations only shows browser activity during the session; it does **not** prove the student earned the certification. Actual proof requires instructor verification of the submitted certificate URL or file (or a future authorized platform API/LTI integration).
- **OS-Level Task Switching:** Chrome extensions cannot block `Alt+Tab`, `Win+Tab`, or OS-level app switching; Certie detects them indirectly via window focus loss (`WINDOW_BLUR`).
- **Third-Party Security:** Certie never bypasses external login walls or scrapes external websites.
