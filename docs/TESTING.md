# Testing

## Reproduce the automated checks

```powershell
npm ci
npm test
npm run lint
npm run build
```

Frontend tests use Vitest, React Testing Library and jsdom. API tests run Supertest against the actual Express app connected to a temporary MongoDB process started by mongodb-memory-server. The test suite clears its own data before each API test.

| Check                 | Verified result                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React tests           | 8 passed. Protected route redirect, password visibility, registration confirmation, session restore and theme, login failures, task creation, list rendering, search/filters, status toggling, empty states and API errors.                                                                                                                                                     |
| API integration tests | 13 passed. Production cookie issuance and clearing, daylight-saving calendar bounds, stale-tab account protection, registration and validation, duplicate accounts, session restore, login/logout, request origin, filtering/sorting/pagination, malformed task IDs, task lifecycle, deadline views, dashboard counts, expired Undo, privacy, CSV and profile/password updates. |
| Browser               | Headless Chromium with a live local Vite app and local Express/MongoDB demo.                                                                                                                                                                                                                                                                                                    |
| Layout                | No document-level horizontal overflow on dashboard, task list, calendar, analytics and settings at 360, 390, 768, 1024, 1366 and 1440 pixels.                                                                                                                                                                                                                                   |
| Lint and build        | ESLint completed without findings and Vite built the production client.                                                                                                                                                                                                                                                                                                         |
| Dependency audit      | npm reported zero known vulnerabilities after upgrading Mongoose, Vitest and the temporary MongoDB package.                                                                                                                                                                                                                                                                     |

## Browser test cases

| Flow                                             | Expected result                                                                          | Observed |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- | -------- |
| Register, refresh and sign in                    | A workspace opens and refresh restores the session                                       | Passed   |
| Create with a subtask, open details and edit     | Saved task and details reflect the submitted fields                                      | Passed   |
| Complete, reopen, delete and refresh before Undo | Status changes, deleted task stays hidden, Undo restores it                              | Passed   |
| Keyboard shortcuts and search                    | N opens the dialog, Escape closes it, / focuses search, matching task appears            | Passed   |
| Calendar and analytics                           | Deadlines, current-date navigation and real completion chart render                      | Passed   |
| Theme, mobile drawer, CSV and logout             | Theme switches, drawer opens the selected page, CSV downloads, logout returns to sign-in | Passed   |
| Second account with first account's task ID      | 404 and an empty second-account list                                                     | Passed   |

The integration test also uses the second account for unauthorized edit, complete, reopen, My Day, delete and restore, including restore after the owner deletes. It checks search, dashboard, calendar counts and CSV for separation. An explicit owner field on create or edit fails validation.

Cross-browser behavior outside Chromium, screen reader behavior, and the hosted Atlas/Render/Vercel workflow still need verification.

The engineering-review Chromium run also verified filter disclosure, mobile drawer focus wrapping and restoration, and the shared-cookie account-switch case. When an old tab attempted to load tasks under a different cookie, it displayed a session error and returned to sign-in. The newer cookie session remained valid.
