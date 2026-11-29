import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const IMAGES_DIR = path.join(DOCS_DIR, 'images');
const OUT_PDF = path.join(DOCS_DIR, 'Certie_User_Manual.pdf');
const TMP_HTML = path.join(DOCS_DIR, '.manual-render.tmp.html');

function imgDataUri(filename) {
  const full = path.join(IMAGES_DIR, filename);
  if (!fs.existsSync(full)) return '';
  return `data:image/png;base64,${fs.readFileSync(full).toString('base64')}`;
}

function renderFigure(filename, caption, maxWidth = '100%') {
  const src = imgDataUri(filename);
  if (!src) return '';
  return `
  <div class="screenshot-card">
    <img src="${src}" alt="${caption}" style="max-width:${maxWidth};" />
    <div class="screenshot-caption">${caption}</div>
  </div>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Certie — Complete User &amp; Extension Manual</title>
<style>
  @page {
    size: A4;
    margin: 16mm 15mm 16mm 15mm;
  }
  @page :first {
    margin: 0;
  }
  * {
    box-sizing: border-box;
  }
  body {
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
    color: #0f172a;
    font-size: 9.8pt;
    line-height: 1.48;
    margin: 0;
    padding: 0;
  }
  .cover {
    width: 210mm;
    height: 297mm;
    background: linear-gradient(155deg, #0f172a 0%, #1e3a8a 58%, #0284c7 100%);
    color: #ffffff;
    padding: 28mm 22mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
  }
  .cover-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(6, 182, 212, 0.16);
    border: 1px solid rgba(56, 189, 248, 0.45);
    color: #bae6fd;
    font-size: 9.5pt;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 6px 14px;
    border-radius: 999px;
    width: fit-content;
  }
  .cover h1 {
    font-size: 32pt;
    line-height: 1.15;
    margin: 18px 0 10px 0;
    letter-spacing: -0.02em;
  }
  .cover .tagline {
    font-size: 13pt;
    font-weight: 600;
    color: #67e8f9;
    margin-bottom: 18px;
  }
  .cover .subtitle {
    font-size: 12pt;
    color: #e2e8f0;
    max-width: 145mm;
    line-height: 1.6;
  }
  .cover-cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 26px;
  }
  .cover-card {
    background: rgba(255, 255, 255, 0.09);
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 12px;
    padding: 13px 15px;
  }
  .cover-card .label {
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #7dd3fc;
    font-weight: 700;
  }
  .cover-card .val {
    font-size: 9pt;
    font-weight: 600;
    color: #ffffff;
    margin-top: 4px;
    overflow-wrap: break-word;
  }
  .cover-footer {
    border-top: 1px solid rgba(255, 255, 255, 0.2);
    padding-top: 14px;
    display: flex;
    justify-content: space-between;
    font-size: 9pt;
    color: #cbd5e1;
  }

  h1.section-title {
    font-size: 17pt;
    color: #0f172a;
    border-bottom: 2.5px solid #2563eb;
    padding-bottom: 5px;
    margin: 0 0 10px 0;
    page-break-after: avoid;
  }
  .section-kicker {
    font-size: 8.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #2563eb;
    margin-bottom: 2px;
  }
  h2 {
    font-size: 12pt;
    color: #1e3a8a;
    margin: 14px 0 6px 0;
    page-break-after: avoid;
  }
  p {
    margin: 0 0 7px 0;
  }
  ul, ol {
    margin: 4px 0 9px 0;
    padding-left: 20px;
  }
  li {
    margin-bottom: 3px;
  }
  code {
    font-family: Consolas, 'Courier New', monospace;
    font-size: 8.8pt;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    padding: 1px 5px;
    border-radius: 4px;
    color: #0f172a;
  }
  pre {
    background: #0f172a;
    color: #f8fafc;
    padding: 9px 11px;
    border-radius: 8px;
    font-family: Consolas, 'Courier New', monospace;
    font-size: 8.5pt;
    line-height: 1.42;
    margin: 6px 0 10px 0;
    page-break-inside: avoid;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 7px 0 11px 0;
    font-size: 8.9pt;
    page-break-inside: avoid;
  }
  th {
    background: #1e3a8a;
    color: #ffffff;
    text-align: left;
    padding: 6px 8px;
    font-weight: 600;
  }
  td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    vertical-align: top;
  }
  tr:nth-child(even) td {
    background: #f8fafc;
  }
  .callout {
    border-left: 4px solid #2563eb;
    background: #eff6ff;
    padding: 8px 11px;
    border-radius: 0 8px 8px 0;
    margin: 7px 0 10px 0;
    font-size: 9.2pt;
    page-break-inside: avoid;
  }
  .callout-warn {
    border-left-color: #d97706;
    background: #fffbeb;
  }
  .callout-safe {
    border-left-color: #059669;
    background: #ecfdf5;
  }
  .page-break {
    page-break-before: always;
  }
  .step-box {
    border: 1px solid #e2e8f0;
    background: #ffffff;
    border-radius: 8px;
    padding: 8px 11px;
    margin-bottom: 8px;
    page-break-inside: avoid;
  }
  .step-num {
    display: inline-block;
    background: #2563eb;
    color: #ffffff;
    font-weight: 700;
    font-size: 8.2pt;
    padding: 1px 7px;
    border-radius: 999px;
    margin-right: 6px;
  }
  .screenshot-card {
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    border-radius: 9px;
    padding: 8px;
    text-align: center;
    margin: 8px 0 10px 0;
    page-break-inside: avoid;
  }
  .screenshot-card img {
    width: 100%;
    height: auto;
    border-radius: 6px;
    border: 1px solid #cbd5e1;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
  }
  .screenshot-caption {
    font-size: 8.2pt;
    color: #475569;
    margin-top: 5px;
    font-style: italic;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    align-items: start;
    page-break-inside: avoid;
  }
  .badge {
    display: inline-block;
    font-size: 7.8pt;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    border: 1px solid transparent;
  }
  .b-blue { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
  .b-green { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
  .b-amber { background: #fffbeb; color: #b45309; border-color: #fde68a; }
  .b-red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
  .b-slate { background: #f1f5f9; color: #334155; border-color: #cbd5e1; }
</style>
</head>
<body>

<!-- COVER PAGE -->
<section class="cover">
  <div>
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:26px;">
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="56" height="56" rx="14" fill="#0F172A" stroke="#38BDF8" stroke-width="2"/>
        <path d="M32 13L47 18.5V31C47 41.2 40.4 49.4 32 52.5C23.6 49.4 17 41.2 17 31V18.5L32 13Z" fill="#F0F9FF" stroke="#06B6D4" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M24.5 32.5L29.8 37.8L40.5 26.5" stroke="#1D4ED8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div>
        <div style="font-size:18pt;font-weight:800;letter-spacing:-0.01em;">Certie</div>
        <div style="font-size:9.5pt;color:#67e8f9;font-weight:600;">Online Certification Monitoring System</div>
      </div>
    </div>

    <div class="cover-badge">Official Documentation &amp; User Manual</div>
    <h1>Complete Setup, Instructor, Student &amp; Extension Guide</h1>
    <div class="tagline">Secure. Monitor. Certify.</div>
    <p class="subtitle">
      A beginner-friendly visual guide covering system overview, local setup, Vercel &amp;
      Supabase deployment, instructor assignment and verification workflows,
      student tracking-link enrollment, and Chrome Manifest V3 extension installation.
    </p>

    <div class="cover-cards">
      <div class="cover-card">
        <div class="label">Instructor Website</div>
        <div class="val">https://certiedashboard.vercel.app/admin</div>
      </div>
      <div class="cover-card">
        <div class="label">Student Tracking Link Format</div>
        <div class="val">https://certiedashboard.vercel.app/track/[token]</div>
      </div>
      <div class="cover-card">
        <div class="label">Student Dashboard Location</div>
        <div class="val">Certie Chrome Extension (Student Portal)</div>
      </div>
      <div class="cover-card">
        <div class="label">Supported Platforms</div>
        <div class="val">Cisco NetAcad • IBM SkillsBuild • Workato • Other</div>
      </div>
    </div>
  </div>

  <div class="cover-footer">
    <span>Certie Platform v2.0.0 (Manifest V3 + Next.js 15 + Supabase)</span>
    <span>Illustrated Academic Reference Manual</span>
  </div>
</section>

<!-- SECTION 1: PROJECT OVERVIEW -->
<div class="section-kicker">Section 1</div>
<h1 class="section-title">Project Overview, Features &amp; Architecture</h1>

<p>
  <strong>Certie</strong> is an academic <strong>External Certification Monitoring System</strong> built with
  <strong>Next.js 15 (App Router)</strong>, <strong>TypeScript</strong>, <strong>Supabase PostgreSQL</strong>, and a
  <strong>Google Chrome Manifest V3 Extension</strong>. Instructors assign external online courses and certifications
  from platforms such as Cisco Networking Academy, IBM SkillsBuild, and Workato Academy. Students enroll via unique
  tracking links, complete monitored browser sessions through the Chrome extension, and submit completion evidence for instructor verification.
</p>

<div class="callout callout-warn">
  <strong>Scope &amp; Honesty Notice:</strong> Certie does <strong>not</strong> host third-party course questions, scrape protected external websites,
  bypass login walls, or read private quiz answers/grades inside Cisco, IBM, or Workato. Direct platform OAuth/LTI
  grade sync is planned via modular adapters (<code>shared/src/platforms/index.ts</code>), while current verification relies
  on student-submitted public badge URLs or uploaded certificate files.
</div>

<h2>Implemented vs. Planned Features</h2>
<table>
  <thead>
    <tr>
      <th style="width:26%;">Component</th>
      <th style="width:56%;">Capabilities</th>
      <th style="width:18%;">Status</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Instructor Dashboard</strong></td>
      <td>Supabase Auth &amp; Demo PIN login; CRUD for external certifications; tracking link generate/copy/regenerate/deactivate; live metrics &amp; student monitoring filters; session timelines; evidence verification.</td>
      <td><span class="badge b-green">Implemented</span></td>
    </tr>
    <tr>
      <td><strong>Tracking Link Enrollment</strong></td>
      <td>Public <code>/track/[token]</code> landing page; server token validation; duplicate-safe enrollment into <code>enrollments</code>; anti-impersonation cookie; extension readiness ping &amp; redirect.</td>
      <td><span class="badge b-green">Implemented</span></td>
    </tr>
    <tr>
      <td><strong>Chrome Extension (MV3)</strong></td>
      <td>Toolbar popup, Student Certification Portal (<code>portal.html</code>), scoped <code>/track/*</code> bridge, URL/domain allowlist tracking, tab/focus/fullscreen monitoring, offline event queue.</td>
      <td><span class="badge b-green">Implemented</span></td>
    </tr>
    <tr>
      <td><strong>Platform API / LTI Sync</strong></td>
      <td>Modular <code>PlatformAdapter</code> registry prepared for future authorized Cisco/IBM/Workato grade integrations.</td>
      <td><span class="badge b-amber">Planned</span></td>
    </tr>
    <tr>
      <td><strong>Mobile Chrome Support</strong></td>
      <td>Desktop Google Chrome (Windows/macOS/Linux) only; Chrome Android/iOS do not support unpacked MV3 extensions.</td>
      <td><span class="badge b-red">Not Supported</span></td>
    </tr>
  </tbody>
</table>

<h2>Live Production URLs</h2>
<ul>
  <li><strong>Instructor Sign-In &amp; Console:</strong> <code>https://certiedashboard.vercel.app/</code> and <code>https://certiedashboard.vercel.app/admin</code></li>
  <li><strong>Student Tracking Page:</strong> <code>https://certiedashboard.vercel.app/track/[token]</code> — where <code>[token]</code> is a unique token generated per certification assignment (not a universal static link).</li>
  <li><strong>Student Dashboard:</strong> There is no separate student web homepage; after enrolling via a tracking link, students use the <strong>Student Certification Portal</strong> inside the Certie Chrome Extension.</li>
</ul>

<!-- SECTION 2: INSTRUCTOR USER GUIDE -->
<div class="page-break"></div>
<div class="section-kicker">Section 2</div>
<h1 class="section-title">Instructor User Guide</h1>

<div class="step-box">
  <span class="step-num">Step 1</span><strong>Open the Website &amp; Sign In</strong>
  <p style="margin-top:4px;">Navigate to <code>https://certiedashboard.vercel.app/</code> (or <code>http://localhost:3000/</code> locally). Choose <strong>Supabase Auth</strong> (Instructor Email + Password → <strong>Sign In with Supabase Auth</strong>) or <strong>Demo PIN Mode</strong> (Demonstration PIN, default <code>2026</code> in academic demos → <strong>Enter Academic Demo Dashboard</strong>) to enter <code>/admin</code>.</p>
</div>
${renderFigure('instructor-login.png', 'Instructor Sign-In Page (/) with Supabase Auth and Demo PIN Mode tabs')}

<div class="step-box">
  <span class="step-num">Step 2</span><strong>Create a Certification Assignment</strong>
  <p style="margin-top:4px;">Click <strong>Certifications</strong> in the left sidebar → click <strong>+ New Certification Assignment</strong>. Fill in Title, External Learning Platform, Description, External Course URL, Allowed Domains, Monitoring Policy (<code>Course Monitoring</code> or <code>Assessment Monitoring</code>), Violation Threshold, Target Sections (or <code>ALL</code>), optional Deadline, and keep <strong>Generate a unique student tracking link immediately upon creation</strong> checked, then click <strong>Create Assignment</strong>.</p>
</div>
<div class="grid-2">
  ${renderFigure('instructor-certifications.png', 'External Certification Assignments (/admin/certifications)')}
  ${renderFigure('instructor-create-modal.png', 'Create Certification Assignment Modal')}
</div>

<div class="page-break"></div>
<div class="step-box">
  <span class="step-num">Step 3</span><strong>Generate, Copy &amp; Manage Tracking Links</strong>
  <p style="margin-top:4px;">On any certification card, use the <strong>Student Tracking Link</strong> box: click <strong>Generate Tracking Link</strong> (if none exists), click <strong>Copy</strong> to share <code>.../track/&lt;token&gt;</code> with students, click <strong>Regenerate</strong> to rotate the token and invalidate old links, or click <strong>Deactivate</strong> / <strong>Reactivate</strong>. Click <strong>View Students (N)</strong> to view the enrollment roster breakdown.</p>
</div>
${renderFigure('instructor-tracking-link.png', 'Certification Card showing Enrollment Counts, Student Tracking Link, Copy, Regenerate, and Deactivate Controls', '520px')}

<div class="step-box">
  <span class="step-num">Step 4</span><strong>Monitor Student Enrollments, Sessions &amp; Violations</strong>
  <p style="margin-top:4px;">Open <strong>Student Monitoring</strong> (<code>/admin</code>) to review the 6 live summary cards and table. Search by student name/ID or filter by Section, Certification, Course Status, Verification State, or <strong>Only show enrollments with violations</strong>. Click <strong>Session</strong> on any row to open <code>/admin/sessions/[id]</code> and inspect External URLs Visited and the Chronological Event Timeline.</p>
</div>
${renderFigure('instructor-monitoring.png', 'Student Certification Monitoring Overview (/admin)')}

<div class="page-break"></div>
<div class="step-box">
  <span class="step-num">Step 5</span><strong>Verify or Reject Completion Evidence</strong>
  <p style="margin-top:4px;">Open <strong>Completion Verification</strong> (<code>/admin/evidence</code>) or scroll to the evidence card on <code>/admin/sessions/[id]</code>. Inspect the submitted Public Certificate / Badge URL or preview/download the uploaded PNG/JPG/WEBP/PDF file, enter optional Verification Notes, and click <strong>Mark as Verified</strong> or <strong>Reject Evidence</strong>.</p>
</div>
${renderFigure('instructor-evidence.png', 'Completion Evidence Verification Queue (/admin/evidence)')}

<h2>Status Badges Reference</h2>
<table>
  <thead>
    <tr>
      <th>Status Group</th>
      <th>Badge</th>
      <th>What It Means</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Enrollment Status</strong></td>
      <td><span class="badge b-slate">Assigned</span> <span class="badge b-blue">In Progress</span> <span class="badge b-green">Course Completed</span></td>
      <td>Tracks student progress from assignment to starting a session to submitting completion evidence. Separate from instructor approval.</td>
    </tr>
    <tr>
      <td><strong>Session Status</strong></td>
      <td><span class="badge b-slate">Ready</span> <span class="badge b-blue">Active</span> <span class="badge b-amber">Paused</span> <span class="badge b-green">Ended</span> <span class="badge b-red">Flagged</span></td>
      <td>Tracks live extension monitoring state. <code>Flagged</code> occurs when an Assessment Monitoring session hits its auto-terminate threshold.</td>
    </tr>
    <tr>
      <td><strong>Verification Status</strong></td>
      <td><span class="badge b-amber">Pending Review</span> <span class="badge b-green">Verified</span> <span class="badge b-red">Rejected</span></td>
      <td>Tracks instructor verification of submitted certificates. Rejected students can resubmit updated evidence.</td>
    </tr>
  </tbody>
</table>

<!-- SECTION 3: STUDENT USER GUIDE -->
<div class="page-break"></div>
<div class="section-kicker">Section 3</div>
<h1 class="section-title">Student User Guide (11-Step Workflow)</h1>

<ol>
  <li><strong>Receive the Tracking Link:</strong> Get your unique link (<code>https://certiedashboard.vercel.app/track/&lt;token&gt;</code>) from your instructor.</li>
  <li><strong>Open the Student Tracking Page:</strong> Open the link in <strong>desktop Google Chrome</strong> to view the assignment details, platform, monitoring policy, and deadline.</li>
  <li><strong>Enroll in the Certification:</strong> Under <em>Step 1: Student Identification &amp; Enrollment</em>, enter your <strong>Full Name</strong>, <strong>Student ID</strong>, and <strong>Section</strong> (or use <strong>Account Sign-In</strong>) and click <strong>Verify Identity &amp; Enroll</strong>. Duplicate enrollments are prevented automatically.</li>
  <li><strong>Read the Monitoring Disclosure:</strong> Review what Certie monitors (visited URLs/domains, tab switches, focus, and fullscreen in Assessment mode) and check all <strong>6 Required Acknowledgments</strong>.</li>
  <li><strong>Install the Chrome Extension:</strong> If not yet installed, follow Section 4 below to load the Certie extension into Chrome.</li>
  <li><strong>Check Extension Readiness:</strong> Confirm <em>Step 2</em> displays the green <strong>Certie Chrome Extension Connected</strong> banner (click <strong>Re-check Extension</strong> after installing).</li>
  <li><strong>Start Monitoring:</strong> Click <strong>Start Monitoring &amp; Continue to External Course</strong>.</li>
  <li><strong>Access the External Course:</strong> Certie starts your session (entering fullscreen if Assessment Monitoring is active) and redirects your tab to the external course platform.</li>
  <li><strong>Complete the Course &amp; Assessment:</strong> Study and complete the external course. Click the pinned <strong>Certie</strong> toolbar icon anytime to check your timer, violations, sync status, or click <strong>End Monitoring Session</strong> when finished.</li>
  <li><strong>Submit Completion Evidence:</strong> Click the <strong>Certie</strong> icon → <strong>Open Student Portal</strong> → click <strong>Submit Evidence</strong> on your course card → provide a <strong>Public Certificate / Badge URL</strong> and/or upload a certificate image/PDF (max 2 MB), set the date, and click <strong>Submit Completion Evidence</strong>.</li>
  <li><strong>Check Verification Status:</strong> Reopen <strong>Open Student Portal</strong> and click <strong>Refresh</strong> to see whether your submission is <code>Pending Review</code>, <code>Verified</code>, or <code>Rejected</code> (along with any instructor note).</li>
</ol>

<div class="grid-2" style="margin-top:10px;">
  ${renderFigure('student-login.png', 'Student Portal Sign-In inside the Chrome Extension')}
  ${renderFigure('student-assigned-courses.png', 'Assigned External Certifications & Submit Evidence View')}
</div>

${renderFigure('extension-popup.png', 'Certie Chrome Extension Toolbar Popup showing signed-in student and Student Certification Portal launch button', '220px')}

<!-- SECTION 4: CHROME EXTENSION GUIDE -->
<div style="margin-top:16px;"></div>
<div class="section-kicker">Section 4</div>
<h1 class="section-title">Chrome Extension Installation, Usage &amp; Troubleshooting</h1>

<h2>A. System Requirements</h2>
<ul>
  <li><strong>Desktop Google Chrome</strong> on Windows, macOS, or Linux.</li>
  <li><strong>Mobile Chrome Not Supported:</strong> Chrome on Android and iOS cannot install desktop Manifest V3 unpacked extensions.</li>
  <li>Students installing a pre-built ZIP package do <strong>not</strong> need Node.js.</li>
</ul>

<h2>B. Building the Extension (Developers / Instructors)</h2>
<pre>cd certie
npm install
cp extension/.env.example extension/.env   # Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run build:extension                    # Outputs unpacked build to certie/extension/dist
npm run zip:extension                      # Outputs certie/release/certie-extension.zip</pre>

<h2>C. Installing the Unpacked Extension in Chrome (Students)</h2>
<ol>
  <li>If you received <code>certie-extension.zip</code>, extract it to a permanent folder on your computer.</li>
  <li>Open Google Chrome and visit <code>chrome://extensions</code>.</li>
  <li>Enable <strong>Developer mode</strong> (toggle in the top-right corner).</li>
  <li>Click <strong>Load unpacked</strong> (top-left) and select the extracted folder (or <code>certie/extension/dist</code>, which contains <code>manifest.json</code>).</li>
  <li>Verify <strong>Certie: External Certification Monitoring System</strong> appears and is toggled ON.</li>
  <li>Click Chrome's <strong>Extensions puzzle icon</strong> and click <strong>Pin</strong> next to Certie.</li>
</ol>

<h2>D. Updating the Extension</h2>
<p>After rebuilding (<code>npm run build:extension</code>) or replacing your extracted ZIP files, open <code>chrome://extensions</code>, click the circular <strong>Reload (↻)</strong> button on Certie, and refresh any open <code>/track/*</code> tab.</p>

<h2>E. Troubleshooting Reference</h2>
<table>
  <thead>
    <tr>
      <th style="width:27%;">Issue</th>
      <th style="width:73%;">Solution</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Extension Not Detected</strong></td>
      <td>Ensure Certie is enabled in <code>chrome://extensions</code>, click Reload (↻), refresh the <code>/track/...</code> page, and click <strong>Re-check Extension</strong>. Use desktop Chrome (not mobile or guest mode).</td>
    </tr>
    <tr>
      <td><strong>Extension Missing from Toolbar</strong></td>
      <td>Click Chrome's puzzle icon (Extensions) in the top-right and pin <strong>Certie</strong>.</td>
    </tr>
    <tr>
      <td><strong>Fails to Load (Missing Manifest)</strong></td>
      <td>Make sure you selected the folder directly containing <code>manifest.json</code> (<code>extension/dist</code>, not the parent <code>extension/</code> source folder).</td>
    </tr>
    <tr>
      <td><strong>Monitoring Does Not Start</strong></td>
      <td>Ensure Step 1 shows <strong>Enrolled</strong>, Extension shows <strong>Connected</strong>, and all 6 acknowledgements are checked. Reload the page if your session cookie expired.</td>
    </tr>
    <tr>
      <td><strong>Tracking Link Unavailable</strong></td>
      <td>The instructor may have deactivated or regenerated the link, or the assignment is Draft/Archived. Request the active link.</td>
    </tr>
    <tr>
      <td><strong>External Course Does Not Launch</strong></td>
      <td>Allow redirects or click the fallback link in the green confirmation banner after clicking Start Monitoring.</td>
    </tr>
    <tr>
      <td><strong>Events Not Appearing on Dashboard</strong></td>
      <td>Check the Certie popup: ensure status is <code>Active</code> and click <strong>Sync now</strong> if queued. Developers: verify <code>extension/.env</code> had valid Supabase keys before running <code>npm run build:extension</code>.</td>
    </tr>
    <tr>
      <td><strong>Supabase / Backend Errors</strong></td>
      <td>Verify <code>dashboard/.env.local</code> (or Vercel env vars) and <code>extension/.env</code> are configured and <code>supabase/schema.sql</code> was executed in Supabase.</td>
    </tr>
  </tbody>
</table>

<!-- SECTION 5: SECURITY, PRIVACY & LIMITATIONS -->
<div style="margin-top:16px;"></div>
<div class="section-kicker">Section 5</div>
<h1 class="section-title">Security, Privacy &amp; Monitoring Limitations</h1>

<div class="callout callout-safe">
  <strong>Privacy Commitments:</strong> Certie does <strong>not</strong> capture webcam video, microphone audio, continuous screen video,
  keystrokes on external sites, personal passwords, or browsing history outside active sessions. Monitoring operates only while a session is <code>ACTIVE</code>.
</div>

<ul>
  <li><strong>Data Storage &amp; Access Control:</strong> All records reside in Supabase PostgreSQL with Row Level Security (RLS). Students only access their own enrollments and submissions; instructors only manage their authorized assignments. <code>SUPABASE_SERVICE_ROLE_KEY</code> remains strictly server-side inside Next.js API routes/Server Components.</li>
  <li><strong>Browser Extension Boundaries:</strong> Chrome MV3 extensions cannot block OS-level task switching (<code>Alt+Tab</code>, <code>Win+Tab</code>) or disable built-in browser DevTools menus globally across third-party sites. Certie detects window focus loss via <code>chrome.windows.onFocusChanged</code> and fullscreen exits via window state checks.</li>
  <li><strong>Monitoring vs. Proof of Completion:</strong> Browser telemetry records navigation and focus behavior during study/assessment sessions; it is <strong>not</strong> proof of passing an external course. Official completion requires instructor verification of the student's submitted badge URL or certificate file.</li>
</ul>

</body>
</html>
`;

fs.writeFileSync(TMP_HTML, html, 'utf8');

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const browserPath = chromeCandidates.find((p) => fs.existsSync(p));
if (!browserPath) {
  console.error('Chrome/Edge executable not found for headless PDF generation.');
  process.exit(1);
}

const fileUrl = pathToFileURL(TMP_HTML).href;
execFileSync(
  browserPath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-pdf-header-footer',
    `--print-to-pdf=${OUT_PDF}`,
    fileUrl,
  ],
  { stdio: 'inherit' }
);

fs.unlinkSync(TMP_HTML);

const stats = fs.statSync(OUT_PDF);
console.log(`Generated PDF manual: ${OUT_PDF} (${(stats.size / 1024).toFixed(1)} KB)`);
