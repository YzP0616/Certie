# Certie Chrome Extension — Installation, Usage & Troubleshooting Guide

This guide explains how to build, install, use, update, and troubleshoot the **Certie** Google Chrome Extension (**Manifest V3**). No prior technical experience is required for the Chrome installation steps.

---

## Table of Contents

- [A. Requirements](#a-requirements)
- [B. Build the Extension (Developers / Instructors)](#b-build-the-extension-developers--instructors)
- [C. Install the Extension in Chrome (Step-by-Step)](#c-install-the-extension-in-chrome-step-by-step)
- [D. Using the Extension](#d-using-the-extension)
- [E. Updating Your Installed Extension](#e-updating-your-installed-extension)
- [F. Troubleshooting](#f-troubleshooting)

---

## A. Requirements

- **Browser:** **Desktop Google Chrome** (Manifest V3 compatible).
- **Operating System:** Windows, macOS, or Linux desktop/laptop.
- **Important Mobile Limitation:** **Google Chrome on Android and iOS does NOT support desktop Chrome extensions.** Certie cannot run or monitor certification sessions on mobile phones or tablets.
- **For Pre-Built ZIP Users (Students):** You do **not** need Node.js or coding tools—only the extracted extension folder (`certie-extension.zip` unzipped) and desktop Google Chrome.
- **For Building from Source (Developers / Instructors):** Node.js v20+ and npm v10+.

---

## B. Build the Extension (Developers / Instructors)

If you already received a pre-built `certie-extension.zip` or `extension/dist` folder from your instructor, skip directly to **[C. Install the Extension in Chrome](#c-install-the-extension-in-chrome-step-by-step)**.

To build the extension from source:

1. Open the `certie` project folder.
2. Open a terminal inside `certie/`.
3. Install monorepo dependencies:
   ```bash
   npm install
   ```
4. Create `extension/.env` from `extension/.env.example` and add your Supabase project URL and public **anon** key:
   ```bash
   cp extension/.env.example extension/.env
   ```
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   *(Never put `SUPABASE_SERVICE_ROLE_KEY` in `extension/.env`.)*
5. Build the Chrome extension:
   ```bash
   npm run build:extension
   ```
   This compiles TypeScript (`tsc --noEmit`) and bundles Vite into the exact output folder:
   **`certie/extension/dist`**
   (containing `manifest.json`, `popup.html`, `portal.html`, `background.js`, `trackingBridge.js`, `icons/`, and `assets/`).
6. *(Optional)* Create a shareable ZIP for students:
   ```bash
   npm run zip:extension
   ```
   This outputs **`certie/release/certie-extension.zip`**.

---

## C. Install the Extension in Chrome (Step-by-Step)

Follow these steps the first time you install Certie in desktop Google Chrome:

1. **Prepare the extension folder:**
   - If you downloaded `certie-extension.zip`, right-click it and choose **Extract All...** to unzip it into a permanent folder (do not delete this folder afterward, because Chrome reads the extension from it).
   - If you built from source, locate `certie/extension/dist`.
2. **Open Google Chrome** on your computer.
3. In the address bar at the top, type **`chrome://extensions`** and press **Enter**.
4. In the top-right corner of the Extensions page, turn **ON** the **Developer mode** toggle switch.
5. Click the **Load unpacked** button that appears near the top-left.
6. In the folder picker window, select the extracted folder (or **`certie/extension/dist`**—the folder that directly contains `manifest.json`) and click **Select Folder**.
7. **Confirm installation:** Verify that **Certie: External Certification Monitoring System** (version `2.0.0`) appears in your extensions list with its toggle switched **ON** and zero errors.

> *[Screenshot Placeholder: `chrome://extensions` with Developer mode enabled and Certie loaded]*

8. **Pin Certie to your Chrome toolbar (Recommended):**
   - Click the **Extensions puzzle icon** in the top-right of Chrome.
   - Click the **Pin** icon next to **Certie**.
   - The blue shield-and-checkmark Certie icon will now stay visible in your toolbar.

---

## D. Using the Extension

### 1. Opening the Extension Popup
Click the pinned **Certie** shield icon in Chrome's toolbar to open the popup:

![Certie Chrome Extension Popup](images/extension-popup.png)

- **When no session is active:** Shows your signed-in Student ID (if identified) and the **Open Student Portal** button.
- **When a monitoring session is active or paused:** Shows the certification title, platform, monitoring policy (`Course Monitoring` vs. `Assessment Monitoring`), live **Monitored Time**, **Violations** counter, **URLs Logged**, sync status (`Synced with backend` or `Sync now`), **Course Tab**, **Portal**, and **End Monitoring Session**.
- **If a session was flagged:** Shows a red **Session Flagged** card with the termination reason.

### 2. How the Extension Communicates with Tracking Links
- When you open an instructor tracking link (`https://certiedashboard.vercel.app/track/[token]` or `http://localhost:3000/track/[token]`), Certie's scoped content script (`trackingBridge.js`) runs **only on `/track/*` pages**.
- The tracking page sends a `CERTIE_PING` check; the extension responds with `CERTIE_PONG` so the page displays **Certie Chrome Extension Connected**.
- After you enroll and acknowledge the monitoring rules, clicking **Start Monitoring & Continue to External Course** sends the session details to the extension, saves them in `chrome.storage.local`, and redirects your tab to the external course (`external_url`).

### 3. What Activities Are Recorded
Only while a session is **`ACTIVE`**, the background service worker (`background.js`) monitors:
- **External URLs & Allowed Domains (`chrome.tabs.onUpdated`):** Compares visited URLs against the assignment's `allowed_domains` (`ALLOWED_DOMAIN_VISIT` vs. `OFF_DOMAIN_NAVIGATION`).
- **Tab Switches (`chrome.tabs.onActivated`):** Switching between your monitored course tab and Certie's portal tab is allowed. Switching to another tab on an allowed domain logs `ALLOWED_DOMAIN_VISIT`; switching to an unapproved tab logs `TAB_SWITCH`.
- **Window Focus Loss (`chrome.windows.onFocusChanged`):** Switching to another window or application logs `WINDOW_BLUR`.
- **Fullscreen State (`Assessment Monitoring` only):** Certie places the Chrome window into fullscreen on launch and checks window state on focus/tab/bounds changes (`FULLSCREEN_EXIT` if exited).
- **Portal Shortcuts (`Assessment Monitoring` only):** Blocks and logs copy/cut/paste and `F12` / `Ctrl+Shift+I/J/C` on Certie's own portal tab.

> **Important Limitation:** Certie **never** injects scripts into Cisco, IBM, Workato, or other external platforms and cannot read third-party quiz answers, internal lesson progress, or private grades.

### 4. Course Monitoring vs. Assessment Monitoring
- **Course Monitoring:** Logs tab switches and focus changes as activity for instructor review **without** auto-terminating your session. Off-domain navigation (e.g., visiting unrelated AI/search sites) is flagged as a violation for instructor visibility.
- **Assessment Monitoring:** Treats tab switches, off-domain navigation, window focus loss, and fullscreen exits as violations. If `auto_terminate` is enabled and you reach the violation threshold (for example, `3`), the session automatically locks as **`FLAGGED`**.

### 5. Offline Protection & Ending Monitoring
- Every event is queued in `chrome.storage.local` before network sync. If your internet disconnects, events remain queued and sync automatically every 1 minute (`chrome.alarms`), when your connection returns (`online`), or when you click **Sync now** / **End Monitoring Session**.
- Always click **End Monitoring Session** (in the popup or portal) when you finish studying, or **Pause Session** if taking a break.
- Inside the **Student Certification Portal** (`Open Student Portal`), you can confirm recorded events in **Recent Browser Activity** and **External URLs Visited**, and submit your certificate URL or file via **Submit Evidence**.

---

## E. Updating Your Installed Extension

When a new version of Certie is built or distributed:

1. **If building from source:** Run `npm run build:extension` inside `certie/` (or if you received a new ZIP, extract it and replace the files in your unpacked extension folder).
2. Open Google Chrome and go to **`chrome://extensions`**.
3. Find **Certie: External Certification Monitoring System** and click the circular **Reload** icon (`↻`) on its card.
4. Refresh any open `/track/*` or Student Portal tab so it connects to the updated extension.

---

## F. Troubleshooting

### 1. "Certie Chrome Extension Not Detected" on `/track/[token]`
- Confirm Certie is installed and **enabled** (blue toggle ON) in `chrome://extensions`.
- Click the **Reload (`↻`)** button on Certie in `chrome://extensions`, then refresh the `/track/...` tab and click **Re-check Extension**.
- Ensure you opened the tracking link in **desktop Google Chrome** (not Edge/Safari/incognito unless incognito access is enabled on `chrome://extensions`, and not mobile Android/iOS).
- If you deployed the dashboard on a **custom domain** (not `localhost`, `127.0.0.1`, or `*.vercel.app`), add `https://your-domain/track/*` to `content_scripts.matches` in `extension/public/manifest.json` and rebuild (`npm run build:extension`).

### 2. Extension Does Not Appear in Chrome Toolbar
- Open `chrome://extensions` to verify it is listed and enabled.
- Click Chrome's **Extensions puzzle icon** (top-right) and click the **Pin** icon next to **Certie**.

### 3. Extension Fails to Load ("Manifest file is missing or unreadable")
- You likely selected the `certie/extension` source folder instead of the built **`certie/extension/dist`** folder.
- Make sure `npm run build:extension` ran successfully and select the folder that directly contains `manifest.json`.
- If you extracted a ZIP into a nested folder (e.g., `certie-extension/certie-extension/`), open one level deeper until you see `manifest.json`.

### 4. Monitoring Does Not Start After Clicking "Start Monitoring"
- Check that all **6 Required Acknowledgments** are checked and you completed **Step 1 (Enrolled)** first.
- If the page displays *"Please complete student identification before starting monitoring"*, your tracking session cookie may have expired or cookies are blocked—reload the page and re-verify your Student ID.
- Ensure you did not close or reload the extension mid-launch; click **Reload (`↻`)** in `chrome://extensions` and retry.

### 5. Tracking Link Does Not Open / Shows "Tracking Link Unavailable"
- The token may have been **regenerated** or **deactivated** by your instructor, or the assignment status may be `Draft` or `Archived`.
- Confirm you copied the entire URL without extra spaces or truncated characters, and ask your instructor for the current active link.

### 6. External Course Does Not Launch or Redirect
- Check if a popup/redirect blocker stopped navigation; if the green **Monitoring session started** box appears, click the fallback **"Click here if not redirected automatically"** link.
- Confirm the assignment's `external_url` starts with `https://` or `http://`.

### 7. Monitoring Events Are Not Recorded on the Instructor Dashboard
- Click the **Certie** extension icon in the toolbar:
  - Verify the session status badge says **`Active`** (not `Paused`, `Ended`, or `Flagged`).
  - If it says **`X event(s) pending sync`**, click **Sync now** or verify your internet connection.
- **Important for Developers:** If `extension/.env` was missing or empty when `npm run build:extension` ran, the extension has no Supabase URL/key and cannot sync events! Ensure `extension/.env` has valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, rebuild (`npm run build:extension`), and reload the extension in `chrome://extensions`.
- In **Course Monitoring** mode, ordinary tab switches are logged as activity (`0` violations) rather than flagging the session—check the session's **Chronological Event Timeline** on `/admin/sessions/[id]` and ensure **Only show enrollments with violations** isn't hiding clean `Course Monitoring` sessions.

### 8. Supabase / Backend Connection Errors
- If the Student Portal shows *"Supabase is not configured"*, create `extension/.env` from `extension/.env.example` with valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, rebuild with `npm run build:extension`, and reload the extension.
- If the dashboard shows *"Backend Configuration Notice"*, verify `dashboard/.env.local` (or Vercel Environment Variables) has `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, and verify you ran `supabase/schema.sql` in your Supabase SQL Editor.
