# Test report

Environment: Node 22, MongoDB 8 (local `mongod`), Linux. Date: 20 Dec 2026.
Command: `cd backend && npm test` → **21 tests, 21 passed, 0 failed** (output captured at the end of this file's run section).

## Automated API tests (`backend/tests`)
The GST tests run against a **local stand-in HTTP server that simulates a provider**, defined only in `tests/helpers.js`.
It exists to test *our* flow and error handling. It is **not** a real GST lookup and says nothing about any real provider's behaviour.

| # | Area | Test | Expected | Actual |
|---|---|---|---|---|
| 1 | GST | GSTIN format, state code, check digit | valid accepted, bad rejected | Pass |
| 2 | GST | Malformed GSTIN to API | 400, provider not called | Pass |
| 3 | GST | Captcha → lookup → confirm | Company built from lookup; source + timestamp saved; CAPTCHA text not in DB | Pass |
| 4 | GST | Same GSTIN again | 409 | Pass |
| 5 | GST | Wrong CAPTCHA | `CAPTCHA_INVALID`, lookup single-use, no company | Pass |
| 6 | GST | Expired CAPTCHA | `CAPTCHA_EXPIRED` | Pass |
| 7 | GST | Not found / mismatching response / timeout / provider down | proper codes, no company | Pass |
| 8 | GST | Confirm=false (cancel) | 400, nothing created | Pass |
| 9 | GST | Client-supplied company data / unknown ref | 410, nothing created | Pass |
| 10 | GST | No provider configured | `GST_NOT_CONFIGURED` | Pass |
| 11 | Auth | Wrong password, duplicate email, no cookie, logout | 401 / 409 / 401 / session ends | Pass |
| 12 | Auth | bcrypt hash stored, weak passwords rejected, CSRF header required | as stated | Pass |
| 13 | Auth | Forgot password does not reveal if email exists; bad reset token rejected | identical responses; 400 | Pass |
| 14 | Hierarchy | Manager→downstream OK; lead→own reports only; upward/sideways/employee denied | 201 / 403 | Pass |
| 15 | Security | Role escalation (self, admin role, non-admin inviting) | 403 / 400 | Pass |
| 16 | Hierarchy | Manager must outrank report; demotion blocked while reports exist | 400 | Pass |
| 17 | Tasks | Visibility: employee own, lead team, unrelated lead none, others get 404 | as stated | Pass |
| 18 | Tasks | Create, status flow, no reopen by assignee, employee cannot edit, reassign in/out of scope, overdue count, activity history, comments + unsafe evidence URL rejected | as stated | Pass |
| 19 | Tenant isolation | Company B vs Company A tasks, users, comments, deactivate, dashboard, assignment | 404 / 403 / empty | Pass |
| 20 | Users | Deactivation blocks session immediately, reports move up, admin protected | as stated | Pass |
| 21 | Input | Bad ObjectId, `{ "$ne": null }` operator injection in login | 400 | Pass |

Also exercised manually against the running API: seed → login → dashboard JSON → employee blocked from creating a task → captcha endpoint without provider returns `GST_NOT_CONFIGURED`.

## NOT tested / not done
* **Real GST lookup** – no provider credentials were available. The adapter is untested against any real service (see `docs/GST_INTEGRATION.md`).
* **UI in a real browser** – the React app builds (`npm run build`), but I did not run it in a browser, so there are no screenshots or demo video, and the mobile / tablet / desktop layouts and keyboard behaviour are **unverified**. The CSS is written mobile-first-responsive (stacked tables under 700 px, slide-in menu under 900 px), but you must check it.
* **Deployment** – not deployed; instructions are in the README.
* **Email sending** – nodemailer code is in place but untested against a real SMTP server.
* No frontend unit tests.

## Known limitations / unimplemented items
* File attachments (evidence is a validated http(s) link on comments).
* Recurring tasks, subtasks, CSV/PDF export, audit-log viewer, configurable statuses, multi-GSTIN, calendar view, email notifications for tasks.
* Dashboard totals are computed in Node from the visible tasks – fine for a classroom-size company, would move to aggregation for very large data.
* Statuses are fixed: To do → In progress → Submitted for review → Completed.
* Admin role cannot be assigned to others; one admin per company.
