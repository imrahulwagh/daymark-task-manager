# Database

MongoDB stores one user document per account and one task document per task. MongoDB suited this project because each task and its embedded checklist map cleanly to one document. A relational database could model the same relationship and enforce foreign keys.

```mermaid
erDiagram
  USER ||--o{ TASK : owns
  TASK ||--o{ SUBTASK : embeds
  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    int tokenVersion
    date createdAt
    date updatedAt
  }
  TASK {
    ObjectId _id PK
    ObjectId owner FK
    string title
    string description
    string priority
    date dueDate
    string status
    string category
    string myDayDate
    date completedAt
    date deletedAt
    date createdAt
    date updatedAt
  }
  SUBTASK {
    ObjectId _id
    string title
    boolean completed
  }
```

- `User` uses a unique email index. Input is trimmed and email is lowercased. The password hash defaults to excluded in queries. A credential check opts in explicitly. Responses use a four-field user projection.
- `Task.owner` references the creator and is immutable. The API sets it from the verified user. Queries match both owner and active state. Task title, description, category, priority and checklist size are validated. Checklist entries are embedded and updated with their parent.
- `dueDate`, `completedAt`, `deletedAt`, and timestamps are UTC instants. `myDayDate` is a local YYYY-MM-DD selection. A task can be in My Day and overdue at the same time. Today means a deadline on the local calendar date. Upcoming means pending with a deadline from now to 168 hours ahead. Overdue means pending with a deadline earlier than now.
- The owner/state/deadline and owner/deletion/creation indexes support common reads. Calendar counts use the owner/deletion/deadline index and a local-date interval converted to UTC. The TTL index on `deletedAt` makes MongoDB remove soft-deleted rows after roughly 24 hours. Undo lasts 30 seconds and checks that window in the database update. TTL housekeeping can run after its target time.

Illustrative documents with shortened fields:

```json
{
  "_id": "507f1f77bcf86cd799439012",
  "name": "Demo Person",
  "email": "demo@example.test",
  "tokenVersion": 0
}
```

```json
{
  "_id": "507f1f77bcf86cd799439011",
  "owner": "507f1f77bcf86cd799439012",
  "title": "Review notes",
  "priority": "high",
  "status": "pending",
  "dueDate": "2026-12-16T14:00:00.000Z",
  "myDayDate": "2026-12-16",
  "subtasks": [{ "title": "Open project", "completed": true }],
  "completedAt": null,
  "deletedAt": null
}
```
