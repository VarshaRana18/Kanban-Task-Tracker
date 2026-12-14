# Kanban Task Tracker

A full-stack MERN Kanban task tracker with workspace-scoped role-based access control (RBAC), JWT refresh token rotation, optimistic UI updates, and automatic task audit logging.

## Architecture Overview

```
kanban-task-tracker/
├── client/                     # React 19 + Vite + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── api/axiosClient.js  # Axios instance + 401 single-flight refresh & retry
│   │   ├── context/            # AuthContext & useAuth session management
│   │   ├── pages/              # Login (Sign In / Register) & Dashboard
│   │   └── components/         # KanbanBoard, TaskCard, AuditDrawer
│   └── vite.config.js          # Dev proxy (/api -> http://localhost:5000)
└── server/                     # Express 5 + Mongoose 9 REST API
    ├── server.js               # Entry point: loads .env, connects DB, starts server
    └── src/
        ├── app.js              # Express app, CORS, cookie-parser, route mounting
        ├── config/db.js        # MongoDB connection via process.env.MONGO_URI
        ├── models/             # User, Workspace, Task, AuditLog schemas
        ├── middleware/         # protect (Bearer JWT) & checkWorkspaceRole (RBAC)
        ├── controllers/        # auth, workspace, task & audit log handlers
        └── routes/             # /api/auth and /api/workspaces routers
```

## Key Features

### Authentication & Refresh Token Rotation
- **Access tokens (`15m`)** are signed with `JWT_ACCESS_SECRET` and returned in JSON responses, held in memory on the client and sent via `Authorization: Bearer <token>`.
- **Refresh tokens (`7d`)** are signed with `JWT_REFRESH_SECRET`, stored in an `httpOnly`, `sameSite: 'strict'` cookie (`refreshToken`), and persisted on the `User` document.
- Calling `POST /api/auth/refresh` rotates both tokens and invalidates the previous refresh token. Presenting a rotated-out refresh token clears the stored token and returns `401`.
- On the frontend, `axiosClient.js` intercepts `401` responses, deduplicates concurrent refresh requests, refreshes the session via `POST /api/auth/refresh`, and retries the original request once.

### Workspace RBAC
- Every workspace embeds `members: [{ user: ObjectId (ref 'User'), role: 'ADMIN' | 'MEMBER' }]`.
- `checkWorkspaceRole(allowedRoles)` validates `req.params.workspaceId`, verifies membership, enforces role permissions (`403` if unauthorized), and attaches `req.workspace` and `req.memberRole`.
- **ADMIN**: Can create workspaces (auto-assigned `ADMIN`), invite members by email, view/create/update tasks, delete tasks, and view audit logs.
- **MEMBER**: Can view workspaces, view/create/update tasks, and view audit logs.

### Automatic Audit Logging
- `Task` defines a compound index `{ workspace: 1, status: 1 }` and a Mongoose `post('findOneAndUpdate')` hook.
- Updating a task with `Task.findOneAndUpdate(..., { new: true, actorId: req.user._id })` automatically creates an `AuditLog` document recording `actor`, `updatedFields`, and `changes` (ignoring `updatedAt` and `__v`).
- Task creation (`TASK_CREATED`) and deletion (`TASK_DELETED`) explicitly record `AuditLog` entries in `task.controller.js`.

### Optimistic Kanban UI
- `KanbanBoard.jsx` and `TaskCard.jsx` organize tasks into `TODO`, `IN_PROGRESS`, and `DONE` columns with left/right (`←` / `→`) move controls.
- Moving a task updates React state immediately before `PATCH` completes and reverts the task to its previous state with an error toast if the request fails.
- `AuditDrawer.jsx` fetches the latest 30 workspace audit entries whenever opened or after task mutations.

## API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register user, issue access token + refresh cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user, rotate refresh token |
| `POST` | `/api/auth/refresh` | Cookie | Rotate refresh token and issue new access token |
| `POST` | `/api/auth/logout` | Cookie | Clear stored refresh token and cookie |
| `POST` | `/api/workspaces` | Authenticated | Create workspace with creator as `ADMIN` |
| `GET` | `/api/workspaces` | Authenticated | List workspaces for the current user |
| `POST` | `/api/workspaces/:workspaceId/members` | `ADMIN` | Add user by email as `MEMBER` |
| `GET` | `/api/workspaces/:workspaceId/tasks` | `ADMIN`, `MEMBER` | List workspace tasks populated with assignee |
| `POST` | `/api/workspaces/:workspaceId/tasks` | `ADMIN`, `MEMBER` | Create task and log `TASK_CREATED` |
| `PATCH` | `/api/workspaces/:workspaceId/tasks/:taskId` | `ADMIN`, `MEMBER` | Update task and trigger audit post-hook |
| `DELETE` | `/api/workspaces/:workspaceId/tasks/:taskId` | `ADMIN` | Delete task and log `TASK_DELETED` |
| `GET` | `/api/workspaces/:workspaceId/logs` | `ADMIN`, `MEMBER` | Fetch latest 30 workspace audit logs |

## Local Setup

### 1. Server
```bash
cd server
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secrets
npm install
npm run dev
```

### 2. Client
```bash
cd client
npm install
npm run dev
```

The Vite dev server runs at `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.
