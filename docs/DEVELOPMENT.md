# Development checklist

| Phase                        | Work completed                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1. Requirements              | Read both PDF pages and matched the required accounts, task actions, privacy and submission items to the requested scope. |
| 2. Architecture and database | Chose a React workspace, Express REST API, MongoDB documents with embedded subtasks, and an owner reference.              |
| 3. Initialization            | Set up npm workspaces, a shared lockfile, local setup and a temporary database option.                                    |
| 4. Backend                   | Added validation, error handling and health checks.                                                                       |
| 5. Accounts                  | Implemented signed cookies, token version checks, profile/password changes and session revocation.                        |
| 6. Tasks                     | Added CRUD, status transitions, search, filters, sorted views and pagination.                                             |
| 7. Frontend                  | Built responsive auth, workspace, dialog, settings, calendar and reporting screens.                                       |
| 8. Integration               | Connected Axios through the Vite proxy, mounted protected routes, and handled expired sessions and request failures.      |
| 9. Enhancements              | Added My Day, subtasks, undo, CSV, keyboard shortcuts, dark mode and optional local seed data.                            |
| 10. Testing                  | Ran the React and MongoDB-backed API suites and a live Chromium walkthrough.                                              |
| 11. UI refinement            | Checked six viewport widths and captured the requested screenshots.                                                       |
| 12. Documentation            | Wrote the README, API examples, Postman collection and code walkthrough.                                                  |
| 13. Deployment preparation   | Added Vercel rewrites, a Render blueprint and Atlas setup instructions. Hosted verification remains open.                 |
| 14. Submission audit         | Mapped each PDF requirement to implementation and verification. GitHub publication remains open.                          |

## Issues found and fixed

- A single workspace lockfile pins dependencies for both applications.
- The initial dependency audit flagged the Mongoose driver and test tooling. Upgrading Mongoose, Vitest and mongodb-memory-server cleared the audit.
- Mongoose 9 requires explicit pipeline updates. The completion handler now supplies `updatePipeline: true`, preserving the first completion time and passing the API lifecycle and privacy checks.
- The initial production bundle exceeded Vite's chunk warning threshold. Loading the reporting screens on demand split the chart dependency from the main bundle.

## Trade-offs and future work

The API keeps report calculation and sorting in readable JavaScript. Page size is limited, but the API reads the matching documents before sorting. For larger accounts, move sorting and analytics into MongoDB and use cursor pagination. The TTL index handles soft-delete cleanup. Session versions revoke all existing sessions together. Individual session management, an immutable completion history, email workflows and further browser coverage are possible extensions.
