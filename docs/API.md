# Daymark API

Base URL for direct local requests is `http://localhost:5000`. Browsers use the frontend origin and its `/api` proxy. For direct clients, every write still needs `Origin: http://localhost:5173` and `X-Daymark-Request: 1`. Sign in once and keep the cookie jar enabled. The included Postman collection uses blank password variables and saves the ID when a task is created.

Most responses contain JSON. All session endpoints can return 401. Writes can return 403 (origin or header), 400 (validation), or 429 for high-frequency account attempts. Unexpected errors use 500 with a generic message. Task IDs are MongoDB ObjectIds. An inaccessible task returns the same 404 as an absent task.

A signed-in Daymark tab sends `X-Daymark-Account` with the account ID it rendered. If the browser cookie now belongs to another account, Express returns 401 before reading or changing tasks. Direct API clients may omit the header. The verified cookie decides ownership in both cases.

## List query parameters

- `view` accepts `all`, `my-day`, `pending`, `completed`, `overdue`, and `upcoming`.
- `q` searches title and description with a literal, case-insensitive match.
- `status`, `priority`, and `category` combine with the view and search.
- `date`, `from`, and `to` use YYYY-MM-DD in `tz`. The date bounds are inclusive. `tz` defaults to UTC.
- `sort` accepts `smart`, `deadline`, `priority`, `recent`, and `title`.
- `page` starts at 1. `limit` defaults to 25 and can be at most 100.
- Dashboard calendar counts return `{"dates":{"2026-12-16":2}}` with both `from` and `to`.

## Shared examples

`USER` represents this response shape.

```json
{
  "user": {
    "id": "507f1f77bcf86cd799439012",
    "name": "Demo Person",
    "email": "demo@example.test",
    "createdAt": "2026-12-16T14:00:00.000Z"
  }
}
```

`TASK` represents this response shape. Values change after edits and status updates.

```json
{
  "task": {
    "_id": "507f1f77bcf86cd799439011",
    "owner": "507f1f77bcf86cd799439012",
    "title": "Review the assignment",
    "description": "",
    "priority": "medium",
    "category": "Personal",
    "dueDate": null,
    "myDayDate": null,
    "subtasks": [],
    "status": "pending",
    "completedAt": null,
    "deletedAt": null,
    "createdAt": "2026-12-16T14:00:00.000Z",
    "updatedAt": "2026-12-16T14:00:00.000Z",
    "__v": 0
  }
}
```

## GET /api/health

Health and database readiness. Access is **public**. No request body.

Success **200** returns `{"status":"ok"}`. Example failure **503** returns `{"status":"unavailable"}`.

## POST /api/auth/register

Create an account and set the session cookie. Access is **public**. Example body follows.

```json
{
  "name": "Demo Person",
  "email": "demo@example.test",
  "password": "{{demoPassword}}",
  "confirmPassword": "{{demoPassword}}"
}
```

Success **201** returns `USER`. Example failure **409** returns `{"error":"That email is already registered"}`.

## POST /api/auth/login

Set the session cookie. Access is **public**. Example body follows.

```json
{
  "email": "demo@example.test",
  "password": "{{demoPassword}}"
}
```

Success **200** returns `USER`. Example failure **401** returns `{"error":"Sign in to continue"}`.

## POST /api/auth/logout

Revoke account sessions and clear the cookie. Access is **session**. No request body.

Success **204** with an empty body. Example failure **401** returns `{"error":"Sign in to continue"}`.

## GET /api/auth/me

Read the current session. Access is **session**. No request body.

Success **200** returns `USER`. Example failure **401** returns `{"error":"Sign in to continue"}`.

## GET /api/users/profile

Read the account. Access is **session**. No request body.

Success **200** returns `USER`. Example failure **401** returns `{"error":"Sign in to continue"}`.

## PATCH /api/users/profile

Update name/email. Include currentPassword for an email change. Access is **session**. Example body follows.

```json
{
  "name": "Demo Person",
  "email": "demo@example.test"
}
```

Success **200** returns `USER`. Example failure **400** returns `{"error":"Invalid input"}`.

## PATCH /api/users/password

Change the password and rotate the session cookie. Access is **session**. Example body follows.

```json
{
  "currentPassword": "{{demoPassword}}",
  "password": "{{newPassword}}",
  "confirmPassword": "{{newPassword}}"
}
```

Success **204** with an empty body. Example failure **400** returns `{"error":"Invalid input"}`.

## GET /api/tasks

Search, filter, sort and paginate private tasks. Access is **session**. No request body.

Success **200** returns `{"tasks":[],"total":0,"page":1,"categories":[]}`. Example failure **400** returns `{"error":"Invalid input"}`.

## POST /api/tasks

Create a private task. Access is **session**. Example body follows.

```json
{
  "title": "Review the assignment",
  "description": "Read the privacy requirements",
  "priority": "high",
  "dueDate": null,
  "category": "Study",
  "subtasks": [
    {
      "title": "Review ownership",
      "completed": false
    }
  ]
}
```

Success **201** returns `TASK`. Example failure **400** returns `{"error":"Invalid input"}`.

## GET /api/tasks/:id

Read a private task. Access is **session**. No request body.

Success **200** returns `TASK`. Example failure **404** returns `{"error":"Task not found"}`.

## PATCH /api/tasks/:id

Update editable fields. Access is **session**. Example body follows.

```json
{
  "title": "Review the project"
}
```

Success **200** returns `TASK`. Example failure **404** returns `{"error":"Task not found"}`.

## DELETE /api/tasks/:id

Soft-delete a task and return the Undo deadline. Access is **session**. No request body.

Success **200** returns `{"undoUntil":"2026-12-16T14:00:30.000Z"}`. Example failure **404** returns `{"error":"Task not found"}`.

## PATCH /api/tasks/:id/complete

Complete a task. Access is **session**. No request body.

Success **200** returns `TASK`. Example failure **404** returns `{"error":"Task not found"}`.

## PATCH /api/tasks/:id/reopen

Reopen a task. Access is **session**. No request body.

Success **200** returns `TASK`. Example failure **404** returns `{"error":"Task not found"}`.

## PATCH /api/tasks/:id/my-day

Select or deselect today in the supplied timezone. Access is **session**. Example body follows.

```json
{
  "selected": true,
  "tz": "Asia/Kolkata"
}
```

Success **200** returns `TASK`. Example failure **404** returns `{"error":"Task not found"}`.

## PATCH /api/tasks/:id/restore

Restore a task within 30 seconds. Access is **session**. No request body.

Success **200** returns `TASK`. Example failure **404** returns `{"error":"Task not found"}`.

## GET /api/tasks/export

Download private tasks as escaped UTF-8 CSV. Access is **session**. No request body.

Success **200** returns a CSV attachment. Example failure **401** returns `{"error":"Sign in to continue"}`.

## GET /api/dashboard/stats

Read dashboard and analytics. Supply both from and to for calendar counts. Access is **session**. No request body.

Success **200** returns `{"total":0,"pending":0,"completed":0,"overdue":0,"week":[],"todayTotal":0,"todayCompleted":0,"todayTasks":[],"upcoming":[],"high":[],"priority":[]}`. Example failure **400** returns `{"error":"Invalid input"}`.
