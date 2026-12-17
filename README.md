# Daymark – Personal Task Manager

Daymark is a full-stack personal task manager for organizing daily work, managing deadlines, and tracking progress. Each account has a private workspace, with task ownership enforced by the Express API and MongoDB queries.

![Node.js 24 LTS](https://img.shields.io/badge/Node.js-24%20LTS-339933) ![React 19](https://img.shields.io/badge/React-19-087EA4) ![Express 5](https://img.shields.io/badge/Express-5-222222) ![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-00684A)

[![CI](https://github.com/imrahulwagh/daymark-task-manager/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/imrahulwagh/daymark-task-manager/actions/workflows/ci.yml)

![Daymark dashboard with task totals, weekly activity, and upcoming deadlines](docs/screenshots/dashboard.png)

## Key features

- Register and sign in, update your profile, and change your password.
- Create, edit, complete, reopen, and delete personal tasks. Undo an accidental deletion within 30 seconds.
- Organize tasks by deadline, priority, category, and subtasks. Search, sort, and filter your workspace.
- Pick tasks for My Day, review deadlines on the calendar, and track activity in Analytics.
- Export your tasks as CSV, switch themes, and use keyboard shortcuts.

## Application screenshots

<details>
<summary>View the other eight screens</summary>

| Sign in                                                                                | Task list                                                                         |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![Daymark sign-in form](docs/screenshots/login.png)                                    | ![Task list with deadline and priority badges](docs/screenshots/tasks.png)        |
| **Create a task**                                                                      | **Calendar**                                                                      |
| ![Task dialog with deadline, priority, and subtasks](docs/screenshots/create-task.png) | ![Calendar showing tasks grouped by deadline date](docs/screenshots/calendar.png) |
| **Analytics**                                                                          | **Profile and settings**                                                          |
| ![Completion trends and priority distribution](docs/screenshots/analytics.png)         | ![Profile and workspace settings](docs/screenshots/profile.png)                   |
| **Mobile task list**                                                                   | **Dark mode**                                                                     |
| ![Task list at a narrow mobile viewport](docs/screenshots/mobile.png)                  | ![Dashboard in dark mode](docs/screenshots/dark-mode.png)                         |

</details>

## Technology stack

| Layer        | Tools                                                                       |
| ------------ | --------------------------------------------------------------------------- |
| Frontend     | React 19, React Router, Vite, Tailwind CSS, Axios, Lucide, and Recharts     |
| API          | Node.js 24 LTS, Express 5, Zod, bcryptjs, and JWT                           |
| Data         | MongoDB and Mongoose                                                        |
| Verification | Vitest, React Testing Library, Supertest, MongoDB Memory Server, and ESLint |

## System architecture

```mermaid
flowchart LR
  UI["React workspace"] -->|"Axios · /api"| Proxy["Vite or Vercel proxy"]
  Proxy --> API["Express routes"]
  API --> Auth["Authentication middleware"]
  Auth -->|"Verified account ID"| Model["Mongoose queries"]
  Model --> DB[("MongoDB")]
```

React uses Axios to reach Express through a same-origin proxy. Authentication middleware verifies the session, then task handlers query MongoDB through Mongoose with the verified account as the owner. See [architecture](docs/ARCHITECTURE.md) and [database design](docs/DATABASE.md).

## Getting started

Install **Node.js 24 LTS** with npm and Git. Allow the first dependency install and demo launch to download required packages and the MongoDB binary.

```sh
git clone https://github.com/imrahulwagh/daymark-task-manager.git
cd daymark-task-manager
npm ci
npm run setup
npm run demo
```

On Windows PowerShell, use the same clone and directory commands, then run these equivalents if the PowerShell execution policy blocks `npm.ps1`.

```powershell
npm.cmd ci
npm.cmd run setup
npm.cmd run demo
```

Open [http://localhost:5173](http://localhost:5173/) and register an account. The API listens on port 5000. Demo data persists during the process lifetime and is discarded when it stops. For persistent storage, start local MongoDB or configure Atlas, set `MONGO_URI` in `server/.env`, and run `npm run dev`.

## Environment variables

`npm run setup` creates local files from [server/.env.example](server/.env.example) and [client/.env.example](client/.env.example) and generates the server JWT secret.

| Variable             | Where      | Local value or purpose                                                                            |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| `MONGO_URI`          | Server     | `mongodb://127.0.0.1:27017/daymark` for persistent local storage                                  |
| `JWT_SECRET`         | Server     | Setup generates a random value. Configure a random secret of at least 32 characters in production |
| `APP_ORIGIN`         | Server     | `http://localhost:5173` locally. Use the exact frontend HTTPS origin in production                |
| `PORT`               | Server     | `5000` locally. Render supplies the production port                                               |
| `TRUST_PROXY`        | Server     | `0` locally. Match the trusted proxy hop count in production                                      |
| `NODE_ENV`           | Server     | Set to `production` for secure production cookies                                                 |
| `VITE_API_BASE`      | Client     | `/api` for the same-origin proxy                                                                  |
| `DAYMARK_API_TARGET` | Vite shell | Defaults to `http://localhost:5000`. Set it before starting Vite if the API port changes          |

## Project structure

```text
client/src/          React pages, components, state, and HTTP client
server/src/          Express routes, authentication, and Mongoose models
server/tests/        MongoDB-backed API tests
scripts/             Local environment setup
docs/                Technical guides, Postman collection, and screenshots
.github/workflows/   Continuous integration
```

## API overview

| Route                            | Purpose                                              |
| -------------------------------- | ---------------------------------------------------- |
| `/api/auth/*`, `/api/users/*`    | Sessions and profile management                      |
| `/api/tasks`, `/api/tasks/:id/*` | Private task reads, writes, status changes, and undo |
| `/api/tasks/export`              | Export the authenticated account’s tasks             |
| `/api/dashboard/stats`           | Calendar counts and productivity reports             |
| `/api/health`                    | API and database readiness                           |

See the [API reference](docs/API.md) and [Postman collection](docs/Daymark.postman_collection.json).

## Authentication and privacy

The API hashes passwords with bcrypt and issues an HTTP-only JWT cookie. Protected requests verify the token and the account’s session version. Zod validates input, and the server derives ownership from the verified account. Task reads, mutations, reports, and CSV export share that rule.

The task lookup in [server/src/tasks.js](server/src/tasks.js) uses this owner-scoped query.

```js
const active = (req) => ({ owner: req.user.id, deletedAt: null });
// In the task detail handler:
const found = await Task.findOne({ ...active(req), _id: req.params.id });
```

An authenticated request gets **404** for a task outside its workspace, just as it does for a missing task. An invalid or expired session gets **401**. A signed-in browser tab also sends its expected account ID. If another tab has changed the shared cookie to a different account, the API rejects the request with **401** before it reaches the protected handler.

## Testing and quality assurance

```sh
npm test
npm run lint -- --max-warnings=0
npm run build
```

The local submission checks passed **8 frontend tests and 13 API integration tests**. ESLint reported zero warnings, and the production client built successfully. The earlier Chromium review verified two-account isolation, stale-tab handling, keyboard navigation, and 30 responsive checks across six viewport widths. The [testing guide](docs/TESTING.md) records coverage and limitations.

## Deployment

The repository includes [Render configuration](render.yaml), [Vercel rewrites](vercel.json), and a [deployment guide](docs/DEPLOYMENT.md) for MongoDB Atlas, Render, and Vercel. The hosted flow has not been verified.

## Known limitations

- Demo data is temporary. Use a persistent MongoDB URI for long-term use.
- Logout revokes all active sessions for the account.
- Sorting and analytics run in the API process after fetching matching documents. Reopening a task clears its recorded completion from the activity chart.
- Browser verification covered Chromium. Screen-reader testing and other browser engines remain unverified.

## Future improvements

- Add per-session revocation and a separate completion history.
- Move high-volume filtering, sorting, and reporting into MongoDB.
- Add cross-browser and assistive-technology coverage.

## Author

**Rahul Wagh** · [GitHub](https://github.com/imrahulwagh) · [LinkedIn](https://www.linkedin.com/in/rahulwagh22/)
