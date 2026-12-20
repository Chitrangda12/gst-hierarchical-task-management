# Targeted fixes applied

This is a targeted patch of the existing project. Existing screens, API routes, task workflow, GST lookup/review flow, and role structure were kept intact.

## Fixes

- **Reporting hierarchy safety:** employee edits now reject self-reporting and manager assignment to a descendant (cycle creation). Role changes validate the full descendant subtree, not just direct reports, so they cannot invalidate deeper reporting levels.
- **Password reset session invalidation:** a password reset increments the user's session version. Existing JWT sessions are rejected on subsequent authenticated requests; newly issued sessions use the current version.
- **Task audit consistency:** task updates and status changes save the task first, then append activity records. This avoids logging a change before the underlying task save succeeds.

## Verification

- `node --check` passed for every JavaScript file under `backend/src`.
- Automated backend tests were not run because `backend/node_modules` is absent in this environment. Run `npm install` and `npm test` in the backend folder before relying on the test report.

## GST provider note

The existing provider adapter and CAPTCHA/review flow were left unchanged. The project still needs an authorized, configured GST lookup provider and a real integration check; this cannot be safely completed by inventing credentials or bypassing the portal's CAPTCHA.
