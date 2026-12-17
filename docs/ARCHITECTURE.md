# Architecture

MERN stands for MongoDB, Express, React and Node.js. MongoDB stores accounts and task documents. Mongoose adds schema rules, indexes and a predictable query API. Express handles routes and middleware on Node.js. React renders the workspace and updates it after API requests. Vite provides local development and a production build. React Router handles navigation. Axios wraps HTTP requests. Recharts renders activity from backend counts.

```mermaid
flowchart LR
  React["React + context"] -->|"Axios"| Proxy["Vite / Vercel"]
  Proxy --> Express["Express API"]
  Express --> Auth["Cookie and account middleware"]
  Auth --> Routes["Task / profile handlers"]
  Routes --> Models["Mongoose"]
  Models --> Mongo[("MongoDB")]
```

```mermaid
sequenceDiagram
  participant B as Browser
  participant E as Express
  participant M as MongoDB
  B->>E: PATCH task with cookie, trusted Origin and custom header
  E->>E: Verify origin, JWT and input
  E->>M: Load user and confirm token version
  E->>M: Update by task ID, owner and active state
  alt Matches an active task owned by the user
    M-->>E: Updated document
    E-->>B: 200 JSON
  else Missing or inaccessible
    E-->>B: 404 task not found
  end
```

The client restores authentication through `GET /api/auth/me`. Only the signed-in branch mounts the workspace. Signed-in browser requests identify their expected account with `X-Daymark-Account`. Express checks that it matches the cookie's verified account before continuing, which protects a stale tab when the shared browser cookie switches accounts. A 401 clears the current client account. The workspace is keyed by the account ID, so changing accounts recreates task and dialog state. The server independently authenticates every protected route.

The cookie is HTTP-only to limit direct script access. Production uses a Secure host-only cookie named `__Host-daymark`; development uses a non-Secure localhost cookie. SameSite=Lax, an exact Origin check, and the required custom header are the mutation protections. CORS names the same explicit origin. Successful logout increments `tokenVersion`; successful password changes increment it and replace the current cookie. Authentication errors and input validation become JSON through a central Express error handler. The API sets `Cache-Control: no-store` on its responses.

Known trade-offs include per-account session revocation, per-process rate limits and application-side sorting/reporting. HTTPS, a deployment-specific proxy setting and ongoing dependency updates remain important.
