# GST-Enabled Hierarchical Task Management System (MERN)

Multi-tenant task manager. A company owner registers a workspace from their **GSTIN** (live taxpayer lookup after a human
solves the CAPTCHA), adds employees with reporting lines, and managers assign work down the hierarchy.

> **Read first – GST status:** the live lookup needs a permitted data provider that this project cannot supply by itself.
> The full flow, adapter and error handling are built and tested against a local stand-in, but it has **not** been run
> against a real GST service. Without a configured provider, company registration shows a clear "not available" message
> instead of faking success. See [`docs/GST_INTEGRATION.md`](docs/GST_INTEGRATION.md).

## Stack
MongoDB · Express 4 · React 19 (Vite) · Node 18+ (22 tested). Libraries: Mongoose, zod (validation), bcryptjs, jsonwebtoken, helmet, express-rate-limit, nodemailer, react-router.

## Features
* Company registration: GSTIN format + check-digit validation → CAPTCHA → provider lookup → read-only review → confirm/cancel → workspace + admin created. Source and timestamp stored.
* Auth: sign-up (via company flow or invitation), sign-in/out, bcrypt hashing, httpOnly-cookie JWT, forgot/reset password, protected routes.
* Employees: admin invites, edits, assigns role / manager / department, deactivates and reactivates.
* Hierarchy: Admin > Manager > Team lead > Employee, enforced on the server.
* Tasks: create, edit, reassign, priority, due date, status workflow, comments with evidence link, activity timeline, search / filter / sort / pagination.
* Dashboards: assigned, created, overdue, in progress, completed; team progress and workload for managers and admin.
* In-app notifications. Responsive UI, accessible modals, loading / empty / error states.

## Architecture
```
gst-task-manager/
├─ backend/
│  ├─ src/
│  │  ├─ server.js, app.js          start-up; Express middleware stack (helmet, CORS, CSRF guard)
│  │  ├─ config/                    env parsing, Mongo connection
│  │  ├─ models/                    Company, User, Task, TaskActivity, Comment, Notification, GstLookup
│  │  ├─ routes/index.js            every endpoint + its middleware chain (auth → role → validate)
│  │  ├─ controllers/               request handling (auth, gst, employee, task, dashboard, misc)
│  │  ├─ services/
│  │  │  ├─ permissions.js          ALL hierarchy / visibility rules (read this for the viva)
│  │  │  ├─ gst/provider.js         the only file that talks to the GST data provider
│  │  │  └─ mailer.js, notify.js
│  │  ├─ middleware/                authenticate, requireRole, csrfGuard, validate, error handler
│  │  ├─ validators/schemas.js      zod schemas for every request
│  │  └─ seed/seed.js               demo accounts
│  └─ tests/                        node:test + supertest
├─ frontend/src/                    api.js, auth.jsx, App.jsx (routes), pages/, components/, styles.css
└─ docs/GST_INTEGRATION.md, TEST_REPORT.md
```
Request path: `route → authenticate (loads user from DB) → requireRole → validate (zod) → controller → permissions service → Mongoose (always filtered by req.user.companyId)`.

### Data model
| Collection | Key fields |
|---|---|
| Company | gstin (unique), legalName, tradeName, address, gstStatus, registrationDate, constitution, `gstVerification{verified, source, lookedUpAt, lookupId}` |
| User | companyId, name, email (unique), passwordHash, role, managerId, department, active, status (invited/active) |
| Task | companyId, title, description, creatorId, assigneeId, status, priority, dueDate, submittedAt, completedAt |
| TaskActivity | companyId, taskId, actorId, action, field, previousValue, newValue |
| Comment | companyId, taskId, authorId, content, evidenceUrl |
| Notification | companyId, recipientId, type, message, taskId, read |
| GstLookup | ref, gstin, status, data, source, fetchedAt, expiresAt (CAPTCHA text never stored) |

### Access-control rules
| Rule | Where |
|---|---|
| Tenant isolation: every query includes `companyId` from the session, never from the request. Foreign ids return **404**. | controllers + `visibleTaskFilter` |
| Admin: all people and tasks in own company. | `permissions.js` |
| Manager: assign to self or anyone downstream (direct + indirect). | `canAssignTo` |
| Team lead: same rule; since employees have no reports, this equals direct reports. | `canAssignTo` |
| Employee: cannot create/assign/edit; can change status of own tasks (not reopen completed) and comment. | `taskController` |
| A manager must outrank the report (no cycles possible); roles cannot be changed if it would put reports above their manager. | `employeeController.checkManager` |
| Task visible if created by me, or assigned to me / someone in my tree. | `visibleTaskFilter` |
| Edit/reassign a task: admin, its creator, or a supervisor of the assignee. | `canManageTask` |
| Admin role cannot be granted or removed; admin cannot be deactivated. | `employeeController` |
| Deactivated users lose access immediately (user re-loaded on every request). | `middleware/auth.js` |

Security: bcrypt (cost 12), httpOnly + SameSite cookie, CSRF header (`X-Requested-By`) on all writes, helmet, CORS allow-list, rate limits, zod validation (typed strings block Mongo operator injection), regex-escaped search, password reset/invite tokens stored only as SHA-256 hashes, generic responses for forgot-password.

## Local setup
Prerequisites: Node 18+, MongoDB running locally (or an Atlas URI).
```bash
# 1. backend
cd backend
npm install
cp .env.example .env        # set JWT_SECRET (see comment inside) and MONGODB_URI
npm run seed                # optional demo data (see accounts below)
npm run dev                 # API on http://localhost:5000

# 2. frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173  (proxies /api to :5000)
```
Database setup: nothing to create – Mongoose creates collections and indexes on first run. Use `mongodb://127.0.0.1:27017/gst_task_manager` locally, or a MongoDB Atlas connection string.

To enable the GST lookup add your provider's values to `backend/.env` (`GST_PROVIDER_BASE_URL`, `GST_PROVIDER_API_KEY`, …) – see the GST doc. Email (`SMTP_*`) is optional locally: invite and reset links are printed in the API console (development only) and invite links are also shown to the admin in the UI.

### Demo accounts (seed data, password `Demo@12345`)
| Role | Email |
|---|---|
| Admin | admin@demo.test |
| Manager | manager@demo.test |
| Team lead | lead@demo.test |
| Employee | employee@demo.test, employee2@demo.test |

The demo company is clearly marked **not GST-verified**. Real workspaces can only be created through the GST flow.

## Tests
```bash
cd backend && npm test      # needs MongoDB; uses database gst_task_manager_test (dropped by the tests!)
```
Results and gaps: [`TEST_REPORT.md`](TEST_REPORT.md).

## Build and deploy
Suggested: MongoDB Atlas + backend on Render/Railway + frontend on Vercel/Netlify.

1. **Atlas**: create a free cluster, a database user, allow the backend's IP (or 0.0.0.0/0 for a demo); copy the connection string.
2. **Backend** (Render "Web Service", root `backend`, build `npm install`, start `npm start`). Environment variables:
   `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (long random), `CLIENT_ORIGINS=https://your-frontend`, `CLIENT_URL=https://your-frontend`,
   `GST_PROVIDER_*`, and `SMTP_*` (needed in production for reset/invite emails). Health check: `/api/health`.
3. **Frontend** (root `frontend`, build `npm run build`, output `dist`).
   * Recommended: let the host **proxy `/api` to the backend** so the cookie is first-party (`frontend/vercel.json` does this – replace `YOUR-BACKEND-HOST`; Netlify equivalent: a `/api/*` 200 rewrite). Keep `VITE_API_URL` empty and `COOKIE_SAMESITE=lax`.
   * Alternative (separate origins): set `VITE_API_URL=https://backend/api` at build time, `COOKIE_SAMESITE=none` on the backend, and keep HTTPS on both. Browsers that block third-party cookies may break sign-in in this mode.
   * Deep links / refresh: `vercel.json` and `public/_redirects` send all routes to `index.html`.
4. Never commit `.env`; only `.env.example` files hold placeholders.

## Viva cheat-sheet
* **Why 404 not 403 for other tenants' ids?** It does not confirm the record exists. Isolation is in the query: `{_id, companyId: req.user.companyId, …}`.
* **Where is hierarchy decided?** `services/permissions.js`: `descendantIds` walks `managerId` links level by level inside one company; `canAssignTo`, `canManageTask`, `visibleTaskFilter` build on it.
* **How is fake GST data prevented?** `register-company` accepts only a `lookupRef`; the server builds the company from the stored provider response, single-use and time-limited.
* **Small-change ideas:** add a status (edit `STATUSES` in `models/Task.js`, `schemas.js`, `STATUS_LABEL` in `ui.jsx`); change team-lead scope (one condition in `canAssignTo`); add a task field (model, zod schema, `TaskForm`).
