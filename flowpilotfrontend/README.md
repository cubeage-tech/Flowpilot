# FlowPilot — Frontend

An enterprise-grade Agile & Scrum project management workspace built with **React 19**, **TypeScript**, **Vite**, and **Tailwind CSS v4**.

**Live Demo:** https://flowpilot-ecru.vercel.app/

---

## Features

- **Role-Based Dashboards:** Dedicated workspaces for `Super Admin`, `Admin`, `Project Manager`, `Scrum Master`, `Developer`, `QA Engineer`, and `Viewer`.
- **Scrum & Sprint Management:** Drag-and-drop Scrum board, sprint cycles, product & sprint backlogs, custom work types, daily standups, retrospectives, and requirements documents.
- **Analytics & Reporting:** Real-time burndown/burnup charts, velocity tracking, workload distribution, QA pass rates, and executive reports.
- **QA & Bug Tracking:** Test cases, test coverage, bug reports, and inline verification status tracking.
- **Collaboration & Controls:** Task comments, mentions, attachments, dependencies, time logging, audit logs, and department/user management.
- **Responsive UI:** Built with Tailwind CSS v4, `lucide-react`, and `react-icons`, with lazy-loaded role views.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19 + TypeScript 6 |
| Build Tool | Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Routing | React Router v7 |
| HTTP Client | Axios + Fetch API |
| Icons & Effects | `lucide-react`, `react-icons`, `canvas-confetti` |
| Linting & Testing | `oxlint`, `vitest` |

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root (optional for local development):

```env
VITE_API_URL=http://localhost:8080
```

> By default, `src/config/api.ts` falls back to `http://localhost:8080` on `localhost` and `https://flowpilot-9xed.onrender.com` in production deployments.

### 3. Run the development server

```bash
npm run dev
```

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run `oxlint` |
| `npm run test` | Run unit tests with `vitest` |

---

## Project Structure

```text
src/
├── config/          # API base URL configuration (api.ts)
├── utils/           # Auth and helper utilities
└── components/
    ├── admin/       # Admin dashboard, users, departments, projects, reports, settings
    ├── common/      # Shared layout, login, modals, loading fallback
    ├── developer/   # Developer dashboard, sprint board, mentions, time log
    ├── pm/          # Project Manager projects, sprint planning, task board, workload
    ├── qa/          # QA dashboard, bug reports, test cases, coverage, reports
    ├── scrummaster/ # Scrum board, sprints, backlogs, standups, burndown, retrospective
    ├── superadmin/  # Super Admin dashboard, roles, audit logs, org management
    ├── viewer/      # Read-only executive dashboard, sprint status, reports
    └── *.tsx        # Public landing page sections (Hero, How It Works, Pricing, etc.)
```

---

## Deployment

Deployed on **Vercel**: [https://flowpilot-ecru.vercel.app/](https://flowpilot-ecru.vercel.app/)

- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:** `VITE_API_URL` (your deployed backend URL)
