# Deploy Daymark

Daymark serves its React client from Vercel and its Express API from Render. The browser sends requests to the Vercel site's relative `/api` path. Vercel rewrites those requests to Render, and only Render connects to MongoDB Atlas. Use the existing [Daymark repository](https://github.com/imrahulwagh/daymark-task-manager) on `main`.

## 1. Create the free Atlas database

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/). In your organization, create a project named **Daymark** or select a project dedicated to it.
2. Under **Database Deployments**, create a **Free (M0)** cluster in an available region near your planned Render service. Verify that the plan is free before creating it.
3. In **Database Access**, add a password-authenticated database user, such as `daymark_app`, with a generated password. Under database privileges, grant the built-in `readWrite` role scoped to database `daymark`. Leave the collection unrestricted within that database, since Daymark uses multiple collections and creates indexes. Restrict the user to the Daymark cluster if the option is available.
4. Under **Network Access**, allowlist the outbound CIDR ranges shown under **Connect → Outbound** for the Render service. Render's default ranges are shared with other services in the region. Add your own IP temporarily only if you need to connect locally. The browser and Vercel do not connect to Atlas.
5. In the Atlas cluster's **Connect → Drivers** dialog, copy the Node.js driver URI and add `/daymark` before the query string. Preserve Atlas's options and URL-encode special characters in the database password. The URI will have this general shape:

   ```text
   mongodb+srv://daymark_app:<encoded-password>@<cluster-host>/daymark?retryWrites=true&w=majority
   ```

   Store the completed URI in Render's environment editor. The API opens `daymark` in production and initializes the User and Task indexes before accepting traffic.

You can create the Atlas cluster and database user first, then add Render's outbound ranges once its service exists. An initial Render startup can fail until the ranges and environment values are set.

## 2. Create the free Render API

1. In [Render](https://dashboard.render.com/), connect the GitHub repository. Apply the checked-in [Blueprint](../render.yaml) as a new service, or create a Node web service using the same settings below. Verify **Free** compute before confirming.
2. Use branch `main`, with the **Root Directory** field empty so npm can read the workspace manifests and lockfile. Render reads Node 24 from `.node-version`. Use build command `npm ci --omit=dev`, start command `npm run start -w server`, and health check path `/api/health`.
3. Set the following values on Render. If the Vercel URL has not been assigned yet, use its intended HTTPS origin as an initial value and update it as soon as the actual Production URL is available.

   | Variable      | Value                                                                                                               |
   | ------------- | ------------------------------------------------------------------------------------------------------------------- |
   | `NODE_ENV`    | `production`                                                                                                        |
   | `MONGO_URI`   | Completed Atlas driver URI for `daymark` from step 1                                                                |
   | `JWT_SECRET`  | Use Render's Blueprint-generated secret or generate a unique random value of at least 32 characters                 |
   | `APP_ORIGIN`  | Exact Vercel Production origin, such as `https://your-daymark-project.vercel.app`, without a trailing slash or path |
   | `TRUST_PROXY` | `1` for the Render edge hop in this configuration                                                                   |
   | `PORT`        | Use the value Render supplies                                                                                       |

4. Copy the service's outbound ranges into Atlas, save the environment values and deploy. Confirm that `https://<your-render-service>.onrender.com/api/health` returns HTTP 200 with `{"status":"ok"}`. Production rejects demo mode and starts listening only after MongoDB and the indexes are ready.

## 3. Create the Vercel frontend

1. Import the same GitHub repository into a Vercel **Hobby** project. Keep the repository root as the **Root Directory**, choose **Vite**, and use Node 24. The checked-in [Vercel configuration](../vercel.json) installs with `npm ci --include=dev`, builds with `npm run build`, and publishes `client/dist`.
2. Compare the first rewrite destination with the actual Render URL. The repository uses `https://daymark-api-st5x.onrender.com` as the backend hostname. If Render gives the service a different hostname, replace only that origin in [vercel.json](../vercel.json), keep the `/api/:path*` suffix, commit, and push. Keep the SPA fallback after the API rewrite.
3. Keep `VITE_API_BASE` unset or set it to `/api`. Store `MONGO_URI` and `JWT_SECRET` on Render only. Once Vercel assigns the stable Production hostname, set Render's `APP_ORIGIN` to that exact origin and redeploy the API if it changed.
4. Verify the Render health URL and the Vercel site's `/api/health`. Both must return the ready JSON. Use Vercel's Production URL when testing authentication.

## Authentication and production checks

- Express issues an eight-hour `__Host-daymark` cookie with Secure, HttpOnly, SameSite=Lax, and Path=/, without a Domain attribute. Verify the Vercel response forwards the cookie to the browser, and that refreshing an authenticated page restores the session. Logout clears the cookie and invalidates the account's current sessions.
- Mutation requests require the exact frontend Origin and `X-Daymark-Request: 1`. Axios sends both the session cookie and, after sign-in, the expected account header. The API rejects a mismatched session with 401 and a task outside the signed-in account with 404. Keep the external API rewrite free of CDN caching overrides.
- Open and refresh `/login`, `/register`, `/`, `/tasks/all`, `/calendar`, `/analytics`, and `/settings`. Protected URLs should redirect logged-out visitors to login. Check the UI after signing in.
- Use two synthetic accounts. Test task CRUD, complete and reopen, search, filters, reports, settings, password changes, and CSV export. Verify that the second account cannot access the first account's task and that switching accounts in one tab invalidates protected requests from the stale tab. Confirm the data survives a Render restart if feasible. Remove test tasks through the app.
- For a 403, check the exact Production hostname, forwarded Origin and request header. For a 401 after refresh, inspect the Vercel response's cookie attributes and confirm the browser is using the same frontend origin. A Render cold start can delay the first API request. Preview frontend hostnames require separate configuration if authenticated preview testing is needed.

## Free-tier considerations

Render Free services can spin down after inactivity. The next request may take longer while the service starts and reconnects to Atlas. Atlas Free and Vercel Hobby also have usage limits. Keep Atlas as the persistent data store, and check the dashboards before enabling any feature that changes billing.

- [Atlas Free deployment](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/)
- [Atlas database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)
- [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
- [Render outbound ranges](https://render.com/docs/outbound-ip-addresses)
- [Render Free limits](https://render.com/docs/free)
- [Vercel rewrites](https://vercel.com/docs/routing/rewrites)
- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
