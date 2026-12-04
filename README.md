# ACS — Academic Communication System

**ACS** solves *"Heard in class, never lost after"*: making out-of-class faculty–student communication predictable without overwhelming faculty.

## Architecture & Routes
- **`/`** — Scroll-driven 3D landing page (React Three Fiber, drei, Lenis, Framer Motion) with lazy-loaded 3D canvas, WebGL static gradient fallback, and `prefers-reduced-motion` support.
- **`/login`** — Split-screen sign-in with calm 3D network backdrop, segmented role switcher (`Student | Faculty | CR`), floating-label validation, `"Demo access"` auto-fill, and mock university SSO.
- **`/app`** *(protected)* — Role-adaptive productivity workspace with collapsible desktop sidebar, responsive mobile bottom navigation, `Cmd/Ctrl+K` Command Palette, dark/light toggle, and `localStorage` persistence:
  - **Student**: Glanceable Home with **Smart Ask** live FAQ deflection, compact Doubts/FAQ drawer with peer replies & 3-step Ask modal, and 15-min Cabin Booking with mandatory 140-char agenda & `.ics` export.
  - **Faculty**: Availability toggle (`In Cabin | Online | Away`), **Focus mode**, 3-column auto-classified Triage Board with drag-and-drop & duplicate clustering (`12 similar questions`), 1-click **Convert to FAQ** auto-resolution, Cabin-Hour Manager + Tomorrow's Agenda pre-read, and **Impact** analytics (`/app/impact`).
  - **CR**: Weekly Digest builder with 1-click class publish, ranked Class Pulse, Relay Queue bundling to faculty, and templated Announcements drawer.

---

## Local Setup & Commands

```bash
npm install
npm run dev        # Starts Vite + integrated SSE API on 0.0.0.0:5173 (prints Wi-Fi LAN URL)
npm run build      # Runs tsc --noEmit and builds production chunks into dist/
npm run preview    # Previews dist/ + integrated SSE API on 0.0.0.0:4173
npm run server     # Standalone realtime SSE + API server (0.0.0.0:8787; serves dist/ if built)
npm run test       # Runs backend SSE/notification integration tests
npm run demo:fire  # 5s countdown, then sends a fake urgent student doubt to Faculty (CS301)
npm run demo:reset # Clears live demo notifications/doubts between rehearsals
```

---

## Class Demo Checklist

Keep this open right before going on stage in front of the class:

- **1. Start & Verify Locally**
  - Run `npm run demo:reset` to clear any earlier rehearsal state.
  - Start the app with `npm run dev` (or `npm run build && npm run preview`).
  - Copy the printed **Wi-Fi URL** from the terminal (for example `http://192.168.x.x:5173`). Local fallback: `http://localhost:5173`.
- **2. Set Up Two Devices (or Two Browser Windows)**
  - **Projector / Faculty laptop**: Open `<URL>/login`, pick **Faculty** -> **Demo access** -> **Continue** (or sign in as `m.iyer@cse.univ.edu` / `acs-faculty-2026`).
  - In the Faculty top bar, turn **Live Demo** **ON** (enlarges the gold toast text and glow for the back row) and check that the header shows **`Live`** (green dot).
  - **Student phone / second window**: Open `<URL>/login`, pick **Student** -> **Demo access** -> **Continue** (or `aarav.sharma@cse.univ.edu` / `acs-student-2026`; optional CR demo: `rohan.aggarwal@cse.univ.edu` / `acs-rep-2026`).
  - *(Note: session role is stored per tab via `sessionStorage`, so you can also keep Student and Faculty in two tabs side-by-side without logging each other out.)*
- **3. Rehearse & Trigger**
  - Option A (from another device/tab): Student clicks **Ask a Doubt**, asks a CS301 question (or marks **Urgent** / **Grading**), submits, and shows the live **Sent → Delivered → Seen by faculty** tracker updating when Faculty responds/acknowledges.
  - Option B (solo rehearsal trigger): Run `npm run demo:fire` in a second terminal — switch back to the Faculty window during the 5-second countdown to watch the gold toast, chime, `(N) ACS` tab badge, and pulsing `NEW` Triage Card arrive live.
  - Between practice runs, run `npm run demo:reset`.
- **4. Switch Off 3D Flags If the Laptop Lags**
  - Instant browser toggle (no rebuild needed — open DevTools Console on the page, run, and reload):
    ```js
    localStorage.setItem('acs_feature_flags_v1', JSON.stringify({
      fx: {
        landing3D: false,
        landingParticles: false,
        landingCenterpiece: false,
        landingPostProcessing: false,
        login3D: false,
        workspaceAmbient3D: false,
        cardTilt3D: false,
        bell3D: false
      }
    }));
    ```
    Reset overrides anytime with `localStorage.removeItem('acs_feature_flags_v1')`.
  - Code-level defaults live in `src/config/acsConfig.ts` (`DEFAULT_ACS_CONFIG.fx`). Low-FPS dashboards (`WorkspaceAmbient3D`, `CalmNetworkScene`) also auto-disable 3D via `PerformanceMonitor`, and OS **Reduce motion** disables animations automatically.
- **5. If Campus Wi-Fi Blocks Device-to-Device Traffic**
  - **Windows Firewall**: Allow `Node.js` / TCP port `5173` (or `4173` / `8787`) on Private/Domain networks.
  - **Campus AP Isolation**: Many university Wi-Fi networks block peer-to-peer LAN connections between laptops/phones. If the second device cannot open `http://192.168.x.x:5173`, switch both devices onto a phone **mobile hotspot** and check the newly printed Wi-Fi IP, **or** open two windows (normal + Incognito/side-by-side tab) on the presenter laptop at `http://localhost:5173`.
  - **Drop recovery**: If Wi-Fi drops briefly, the Faculty top bar switches to **`Reconnecting`** or **`Offline`** and automatically catches up missed unread notifications once **`Live`** returns.

---

## Demo Accounts, Hidden Tour & Shortcuts

- **Login**: Click **Demo access** on `/login` for any role (`Student`, `Faculty`, `CR`) or click **Continue with university SSO**.
- **Guided Demo Mode**: Press **`Shift + D`** anywhere inside `/app` to launch the interactive 5-step tour (`Student asks → FAQ deflection → Cabin booking → Faculty triage → CR Weekly Digest`).
- **Workspace Shortcuts**:
  - `Cmd / Ctrl + K` or `/`: Command Palette
  - `N`: Ask a doubt (3-step modal)
  - `B`: Book cabin slot
  - `J` / `K`: Navigate Faculty Triage Board cards
  - `E` / `F`: Reply / One-click Convert to FAQ (Faculty)
  - `?`: Keyboard shortcut sheet

---

## Report Screenshot Checklist

Use this checklist when capturing visuals for your project report & test-plan evidence:

- [ ] **1. 3D Hero (`/`)**: Full-screen 3D communication network with `"Heard in class. Never lost after."`
- [ ] **2. Problem vs Shift (`/` scroll)**: Scattered chaotic message bubbles (`"Chaos. Unread. Lost."`) vs ordered orbiting rings (`"Make it predictable."`)
- [ ] **3. Split-Screen Login (`/login`)**: Calmer 3D network left pane + glass auth card with role switcher
- [ ] **4. Student Home (`/app`)**: Greeting, 3 stat chips, *Faculty Live Now* avatar row, and **Smart Ask** live FAQ deflection match
- [ ] **5. Doubts Drawer & 3-Step Ask Modal (`/app/doubts`)**: Right-side drawer showing highlighted faculty answer + peer replies, and AI duplicate match inside Step 2
- [ ] **6. Cabin Booking (`/app/book`)**: Week strip, 4 slot states (`Available`, `Your slot`, `Full`, `Faculty away`), and Bottom Sheet confirmation + `Add to calendar`
- [ ] **7. Faculty Triage & Focus Mode (`/app` as Faculty)**: Availability toggle, Focus mode active state, 3-column board with `"12 similar questions"` cluster, and Tomorrow's pre-read agendas
- [ ] **8. Faculty Impact (`/app/impact`)**: Doubts deflected, Before/After response time (`38.4h → 3.6h`), and `-76%` inbox volume reduction chart
- [ ] **9. CR Workspace (`/app` as CR)**: Weekly Digest preview card, Class Pulse, Relay Queue, and templated Announcements drawer
- [ ] **10. Mobile & Light Mode**: Responsive `390px` viewport showing Mobile Bottom Nav + Light theme toggle in `/app/settings`
