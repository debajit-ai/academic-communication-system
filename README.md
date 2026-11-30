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
npm run dev      # Starts Vite dev server at http://localhost:5173
npm run build    # Runs tsc --noEmit and builds production chunks into dist/
npm run preview  # Previews production build locally
```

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
