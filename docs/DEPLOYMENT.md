# Deployment

## Prepare the GitHub repository

1. Run `npm ci`, `npm test`, `npm run lint`, and `npm run build`. Confirm that neither `server/.env` nor `client/.env` appears in the change list.
2. Create a GitHub repository you may share with the reviewer. For an empty GitHub repository, use the commands below to commit and push. Run `git init -b main` only if your local folder has no Git repository.
3. Verify the README, screenshots and the latest commit on GitHub. If the repository is private, grant the reviewer access before submitting its URL.

```powershell
git add .
git diff --cached --stat
git commit -m "Build Daymark personal task manager"
git remote add origin <your-github-clone-url>
git push -u origin main
```

## Set up Atlas

1. Create an Atlas deployment and a database user with read/write access to the Daymark database.
2. Configure network access for the Render environment and any authorized local clients. Use scoped access when the hosting plan supports it.
3. Copy the driver URI into Render's `MONGO_URI`. Set a database name such as `daymark` and encode the database password if inserted into the URI. Keep the account credentials in the hosting environment.

## Set up Render

1. Connect the GitHub repository and configure the Node web service using `render.yaml` or its equivalents. Keep the repository root so npm can use the workspace lockfile.
2. Use `npm ci --omit=dev` to build and `npm run start -w server` to start. Render supplies `PORT`. Use Node 24.
3. Set `NODE_ENV=production`, `JWT_SECRET` to a generated random secret and `APP_ORIGIN` to the exact final frontend origin. Set `TRUST_PROXY` for the expected trusted proxy hop count.
4. Check `/api/health` on the Render URL. A healthy response is `{"status":"ok"}`.

## Set up Vercel

1. Import the same repository with its root directory as the project root.
2. Replace the sample Render hostname in the first `vercel.json` rewrite with the actual service hostname, then redeploy. The build is `npm run build`, output is `client/dist`, and Node is 24. Keep the client API base at `/api`.
3. Set Render's `APP_ORIGIN` to the exact Vercel HTTPS origin (or custom domain) with no trailing slash. Redeploy Render after changing it.
4. Visit the frontend's `/api/health`. Register, reload, create a task, sign out, and sign back in. Confirm the HTTPS response sets a Secure HTTP-only cookie for the frontend origin. Verify a direct refresh of `/tasks/all` loads the SPA.
5. Repeat the privacy check with a second account. A first account's task ID should return 404 under the second session.

If startup fails, check the database URI, network access and Render logs. A 403 on mutations usually indicates a different Origin or missing `X-Daymark-Request`. A 401 after reload can indicate a dropped cookie, a changed secret or an expired session. Verify the external rewrite preserves the set-cookie response and original Origin. Configure preview deployments separately if authentication on them is required. A fresh deploy replaces instances and resets in-memory rate limits.

## Hosting references

- [Vercel external rewrites](https://vercel.com/docs/routing/rewrites)
- [Render Node version](https://render.com/docs/node-version)
- [Render HTTP health checks](https://render.com/docs/health-checks)
