# Code walkthrough

| File                        | Responsibility and callers                                                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `client/src/main.jsx`       | Mounts React, BrowserRouter, context providers and the CSS entry point.                                                             |
| `client/src/session.jsx`    | Owns the Axios client, startup session request, auth actions and theme. App and pages consume its contexts.                         |
| `client/src/App.jsx`        | Routes visitors, mounts the signed-in shell, runs global shortcuts and mutations, and owns the shared dialog and Undo notification. |
| `client/src/common.jsx`     | Centralizes logo, dates, empty states and abortable query loading. Used across screens.                                             |
| `client/src/pages.jsx`      | Renders calendar, rows, URL-based filters and pagination. Calls the supplied shell mutation handler.                                |
| `client/src/reports.jsx`    | Loads dashboard metrics, renders completion charts and links to filtered lists. Loaded on demand.                                   |
| `client/src/settings.jsx`   | Submits profile and password forms, changes theme, and downloads personal CSV.                                                      |
| `client/src/TaskDialog.jsx` | Reuses a native dialog for creation, editing and details. Converts local input to UTC and sends editable fields.                    |
| `client/src/index.css`      | Defines responsive layout, themes, component styles and focus treatment.                                                            |
| `server/src/server.js`      | Reads environment settings, opens MongoDB, builds indexes, starts the app and handles shutdown.                                     |
| `server/src/app.js`         | Creates Express, parses and validates account requests, authenticates protected routes and formats errors.                          |
| `server/src/models.js`      | Defines User and Task collections, relationship, allowed values and indexes.                                                        |
| `server/src/tasks.js`       | Implements owner-scoped task routes, sorting, CSV, daily views and dashboard/calendar responses.                                    |
| `server/tests/api.test.js`  | Exercises Express against a temporary MongoDB database.                                                                             |
| `client/src/App.test.jsx`   | Verifies access routing, form behavior and persisted theme in jsdom.                                                                |
| `scripts/setup.js`          | Produces local environment files while preserving existing configuration.                                                           |
| `server/src/seed.js`        | Adds example tasks to an existing development account in a local database.                                                          |

The task scope is reused throughout the API.

```js
const active = (req) => ({ owner: req.user.id, deletedAt: null });
```

`req.user.id` comes from verified middleware. Matching a task ID along with this scope requires it to be active and owned by that account.

1. **Registration.** Submit name, email and both password fields. Zod trims and validates. Express hashes the password, creates the unique email record, sets a cookie and returns public fields.
2. **Login.** Normalize the email, load the hash explicitly and use bcrypt to compare. Sign a JWT carrying the account ID and session version. React receives the public user and opens the workspace.
3. **JWT verification.** Read the HTTP-only cookie, verify the signature and expiry, load the account and compare its session version. Attach the account to the request.
4. **Create.** The dialog converts local date and time to an ISO UTC instant. The API validates the supplied fields, adds the authenticated owner and writes the MongoDB document.
5. **List.** Build an owner-scoped query, add validated filters and a literal search term, sort matching records and return a page. The client aborts outdated requests when filters change.
6. **Edit.** Parse a partial copy of the task input schema and apply an atomic update using the ID and owner scope. Refresh the current view on success.
7. **Complete.** Set status and completion time together. A repeated completion preserves the first timestamp. Reopen clears that timestamp.
8. **Delete/restore.** Set `deletedAt` first. The client receives the undo deadline and saves minimal data in session storage. Restore matches owner, ID, and an unexpired delete time.
9. **Privacy.** Reject unknown fields including owner. Filter all task queries by the verified account. Return a uniform 404 for missing and inaccessible IDs.
10. **Reports.** Load active owned documents. Count pending, overdue, completed, local-day deadlines, and weekly completions. The chart uses the real response.
11. **Password.** Compare the current password, hash the replacement, increment the session version in the same update, and reissue this browser's cookie.
12. **Logout.** Increment the current account's version, clear its cookie and remove the client workspace. Other old tokens fail their next verification.
