# TaskOrbit — Task Management System

A full-stack **Task & Project Management System** for student teams: one place to plan class
projects, share the work, follow deadlines and report progress.

- **Frontend:** React 19 + Vite + Tailwind CSS v4 + Recharts
- **Backend:** Python Flask REST API (JWT authentication, role-based authorization)
- **Database:** MySQL 8 (normalised relational schema, foreign keys, transactions)

Every screen reads and writes real data through the Flask API. Nothing is mocked in the browser and
no application data lives in `localStorage` — only the session token does.

---

## 1. Features

### Project Lead
- Create, edit and delete projects (name, description, start date, deadline, status, assigned teams)
- Create tasks inside projects, assign them to team members, set priority (`High`/`Medium`/`Low`)
  and deadlines
- Monitor progress: pending, in progress, under review, completed and overdue tasks
- Team contribution table, project progress bars and task-status charts
- Project-wise progress reports with date filters and CSV export

### Team Member
- Personal dashboard: total, pending, in-progress, completed and overdue tasks plus completion rate
- Create their own projects and tasks; their progress, calendar entries and reports update
  immediately from the same live data
- Assigned task list, upcoming deadlines and recent comments
- Update status (`To Do → In Progress → Under Review → Completed`)
- Comment on tasks, upload and download attachments, follow task history
- Search and filter their tasks by priority, status, project and deadline

### Admin (class in-charge)
- Full user CRUD, role assignment, activate/deactivate, password reset
- Team management: create teams, assign leads, add/remove members
- Oversight of every project and task in the system
- Global statistics, system activity chart and role distribution
- Audit trail of every action (`activity_logs`) with filters
- System-wide reports including per-user activity

### Cross-cutting
- JWT login, protected API routes and protected React routes with role-based redirection
- Server-side permission checks on every mutation (never UI-only)
- Search, filtering, sorting and pagination on projects, tasks, users and activity
- Comments with author + timestamp, attachments with type/size validation
- Calendar month view and deadline list view with priority/overdue indicators
- Notifications created automatically on assignment, comments, uploads and team changes
- Loading states, empty states, confirmation dialogs and toast feedback everywhere

---

## 2. Project structure

```
task-management-system/
├── backend/
│   ├── app.py                 # Flask app factory, blueprints, error handlers, CORS
│   ├── database.py            # MySQL connection helpers + transactions
│   ├── manage.py              # CLI: init-db / seed / reset / check
│   ├── seed.py                # Realistic demo dataset
│   ├── requirements.txt
│   ├── config/settings.py     # env-driven configuration
│   ├── middleware/auth.py     # JWT decode, @auth_required role guard
│   ├── services/              # access rules, activity logging, notifications
│   ├── routes/                # auth, users, teams, projects, tasks, comments,
│   │                          # attachments, notifications, dashboard, reports, activity
│   └── uploads/               # uploaded task files (runtime)
├── database/schema.sql        # Tables, keys, indexes, constraints
├── frontend/
│   ├── src/
│   │   ├── components/        # ui, layout, dashboard, charts, forms, tasks
│   │   ├── pages/             # Login, Projects, Tasks, Team, Calendar, Reports, …
│   │   ├── dashboards/        # Admin / Manager / Member dashboards
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── hooks/             # useResource, useDebounced
│   │   ├── services/api.js    # REST client (JWT, errors, downloads, CSV export)
│   │   ├── lib/format.js      # enums, colour maps, date helpers
│   │   └── index.css          # Tailwind theme + component layer
│   └── package.json
├── .env.example
└── README.md
```

---

## 3. Quick start

### Prerequisites
- Python 3.11+
- Node.js 20+
- MySQL 8 server running on `127.0.0.1:3306`

### 3.1 Database

```sql
-- as a MySQL admin user
CREATE DATABASE tms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'tms_app'@'localhost' IDENTIFIED BY 'your-password';
GRANT ALL PRIVILEGES ON tms.* TO 'tms_app'@'localhost';
```

`schema.sql` can also be applied directly: `mysql -u root -p < database/schema.sql`.

### 3.2 Configuration

```bash
cp .env.example .env      # then edit DB_USER / DB_PASSWORD / SECRET_KEY
```

### 3.3 Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
python manage.py init-db          # create tables from database/schema.sql
python manage.py seed             # load demo users, teams, projects and tasks
python app.py                     # http://127.0.0.1:5000
```

Useful commands: `python manage.py check` (row counts), `python manage.py reset` (init-db + seed).

### 3.4 Frontend

```bash
cd frontend
npm install
npm run dev                       # http://127.0.0.1:5173
```

The frontend calls the API at the relative path `/api`: the Vite dev server proxies those requests to
`http://127.0.0.1:5000`, and a deployed build talks to the Flask app on the same origin. Override it
with `VITE_API_URL` in `frontend/.env` only if the API runs on a different host.
CORS origins are configured through `CORS_ORIGINS` in the root `.env`.

---

## 4. Demo accounts

| Role         | Email            | Password     |
| ------------ | ---------------- | ------------ |
| Admin        | `admin@tms.dev`  | `Admin@123`  |
| Project Lead | `rohit@tms.dev`  | `Manager@123`|
| Project Lead | `neha@tms.dev`   | `Manager@123`|
| Team Member  | `aditya@tms.dev` | `Member@123` |
| Team Member  | `sneha@tms.dev`  | `Member@123` |

All seeded members follow the `Member@123` pattern, e.g. `karan@tms.dev`, `meera@tms.dev`,
`vikram@tms.dev`, `priya@tms.dev`, `arjun@tms.dev`, `ananya@tms.dev`.
`rahul@tms.dev` is seeded as an **inactive** account to demonstrate access blocking.

The login screen lists these accounts and can fill the form with one click.

---

## 5. REST API

All endpoints are prefixed with `/api` and (except `POST /auth/login`) require
`Authorization: Bearer <jwt>`. Responses use `{ success, data|message, errors? }`.

| Area          | Endpoints |
| ------------- | --------- |
| Auth          | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `PUT /auth/profile`, `PUT /auth/password` |
| Users         | `GET/POST /users`, `GET/PUT/DELETE /users/:id`, `PATCH /users/:id/status`, `PUT /users/:id/password`, `GET /users/options` |
| Teams         | `GET/POST /teams`, `GET/PUT/DELETE /teams/:id`, `POST /teams/:id/members`, `DELETE /teams/:id/members/:userId` |
| Projects      | `GET/POST /projects`, `GET/PUT/DELETE /projects/:id`, `GET /projects/:id/members` |
| Tasks         | `GET/POST /tasks`, `GET/PUT/DELETE /tasks/:id`, `PATCH /tasks/:id/status`, `GET /tasks/:id/history` |
| Comments      | `GET/POST /tasks/:id/comments`, `DELETE /comments/:id` |
| Attachments   | `GET/POST /tasks/:id/attachments`, `GET /attachments/:id/download`, `DELETE /attachments/:id` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `DELETE /notifications/:id`, `DELETE /notifications` |
| Dashboard     | `GET /dashboard` (role-aware payload) |
| Reports       | `GET /reports/project-completion`, `/task-status`, `/overdue`, `/member-performance`, `/team-productivity`, `/system-activity` (`?from=&to=&format=csv`) |
| Activity      | `GET /activity` (admin) |
| Health        | `GET /health` |

---

## 6. Security model

- Passwords hashed with **Werkzeug scrypt** hashes; never returned by any endpoint.
- JWT signed with `SECRET_KEY`, 12-hour expiry (`JWT_EXPIRES_HOURS`), role re-checked from the
  database on every request; deactivated accounts are rejected immediately.
- Authorisation is enforced server-side per row:
  - **Admin** — everything.
  - **Project manager** — only projects where `manager_id` is themselves (and their tasks/teams).
  - **Team member** — tasks assigned to them plus any project they created. They can create
    projects and tasks, manage what they created, and update status/comment/upload on their work.
- Team leadership is independent of the account role: any **active** user can lead a team, and
  leadership is cleared automatically when the lead is deactivated, deleted or removed from the
  team. Changing a user's role never changes the teams they lead.
- SQL is always parameterised; sort columns are whitelisted.
- Uploads: extension allow-list, 10 MB limit, empty-file rejection, random stored filename,
  download requires task visibility.
- CORS restricted to configured origins; JSON responses carry `no-store`.

---

## 7. Verification performed

- `npm run build` — production build passes.
- A 31-check API suite covering login (valid/invalid), role guards (403/401), project + task
  create/update/delete, status workflow, comments, notifications, reports + CSV, search and overdue
  filters — all passing against the live MySQL database.
- Upload tests: allowed file uploads and downloads, `.exe` rejected with `422`, unauthenticated
  download rejected with `401`.
- UI checked in the browser: login for all three roles, role-specific sidebars, admin/manager/member
  dashboards, every route rendering live data, task drawer, and a status change persisted to MySQL.

---

## 8. Deployment

The app deploys to **Vercel** as a single project: the Flask API runs as one Vercel Function and the
built React app is served from the same domain, so the browser keeps calling `/api` — no CORS setup
and no build-time API URL.

### Vercel

Already configured in the repository:

| File | Purpose |
| --- | --- |
| `wsgi.py` | Python entrypoint Vercel detects at the project root; it exposes the Flask `app` |
| `requirements.txt` | runtime dependencies of the function (includes `cryptography`, required by MySQL 8 authentication) |
| `.python-version` | Python 3.12, the version Vercel builds with |
| `vercel.json` | build command: installs the frontend, runs `vite build`, copies `frontend/dist` to `public/` and removes `node_modules` so the Python bundle stays small |
| `.vercelignore` | keeps `.env`, local tooling and `node_modules` out of the upload |
| `backend/app.py` | serves non-API paths from `public/` (Vercel) or `frontend/dist` (local/Docker), so deep links such as `/projects` work |

Steps:

1. Push the project to GitHub, GitLab or Bitbucket (`.env`, `node_modules`, `dist` and `public` are ignored).
2. In Vercel choose **Add New → Project → Import** and select the repository. Keep the root
directory `.` and the detected framework **Flask**; do not change the build command — `vercel.json`
sets it.
3. Create a MySQL 8 database that is reachable from the internet, because Vercel Functions cannot run
a database themselves. Free options include Aiven for MySQL and TiDB Serverless (MySQL compatible);
Railway MySQL works too. Note the host, port, user, password and database name, and download the CA
certificate if the provider supplies one.
4. In **Settings → Environment Variables** add the following for Production, Preview and Development:

   | Variable | Value |
   | --- | --- |
   | `DB_HOST` | database host |
   | `DB_PORT` | `3306` or the port the provider shows |
   | `DB_USER` | database user |
   | `DB_PASSWORD` | database password |
   | `DB_NAME` | database name |
   | `SECRET_KEY` | a long random string (signs the JWTs) |
   | `DB_SSL_CA` | optional path of a CA file inside the repo, e.g. `database/ca.pem` |

5. Deploy, then create the tables and demo data **once** from your own machine, pointing at the
hosted database:

   ```powershell
   $env:DB_HOST="..."; $env:DB_PORT="3306"; $env:DB_USER="..."
   $env:DB_PASSWORD="..."; $env:DB_NAME="..."
   cd backend
   ./.venv/Scripts/python.exe manage.py deploy
   ```

   `deploy` creates the tables only when they are missing and seeds the demo dataset only when the
database is empty, so it is safe to run again. On macOS/Linux use `export DB_HOST=...` and
`python manage.py deploy` instead.

6. Open the deployment URL. `GET /api/health` returns `{"database": true}` when the function can
reach MySQL; the demo accounts below then work.

Vercel specifics to keep in mind:

- Only `/tmp` is writable, so uploaded attachments are stored in a temporary directory and are lost
when an instance is recycled. Durable files need object storage; `UPLOAD_DIR` can point at any
writable path.
- Every request opens its own MySQL connection, so use a database plan that allows a few concurrent
connections.
- The function bundle contains the repository (minus `.vercelignore`), which is why local tooling
such as `.local/` and `frontend/node_modules` must stay excluded.

### Docker (Railway or any container host)

The repository root has a multi-stage `Dockerfile`: it builds the React app, then runs the Flask
API under **gunicorn** and serves the built SPA from the same origin (`/api/*` → API, everything
else → `index.html`). One service, one URL, no CORS setup.

On first boot the container runs `python manage.py deploy`, which creates the tables if they are
missing and loads the demo dataset **only when the database is empty** — restarts never wipe data.

1. Create a project, then **+ New → Database → MySQL**.
2. Create a service from this repository (Railway builds the root `Dockerfile`).
3. In the app service's **Variables**, add:

   | Variable | Value |
   | --- | --- |
   | `DB_HOST` | `${{MySQL.MYSQLHOST}}` |
   | `DB_PORT` | `${{MySQL.MYSQLPORT}}` |
   | `DB_USER` | `${{MySQL.MYSQLUSER}}` |
   | `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
   | `DB_NAME` | `${{MySQL.MYSQLDATABASE}}` |
   | `SECRET_KEY` | a long random string (signs the JWTs) |
   | `FLASK_ENV` | `production` |

4. **Settings → Networking → Generate Domain** to get the public URL.
5. Optional: attach a volume at `/app/backend/uploads` so attachments survive redeploys
   (container filesystems are otherwise ephemeral).

`PORT` is provided by the host and gunicorn binds to it automatically.

### Any other Python host

Run `python manage.py deploy` once, then
`gunicorn --bind 0.0.0.0:$PORT --workers 3 --timeout 120 app:app` from `backend/`, with the built
`frontend/dist` in place and the `DB_*` / `SECRET_KEY` variables set. Managed MySQL providers often
forbid `CREATE DATABASE`, which is why `deploy` skips database-level statements.

---

## 9. Known limitations

- **PDF export** uses the browser's print dialog (Reports → *Print / PDF*); only CSV is generated
  server-side.
- Notifications are in-app only — no email/SMTP delivery is configured.
- Attachments are stored on the backend filesystem (`backend/uploads`), which is appropriate for a
  single-server deployment; object storage would be needed to scale horizontally.
- The Flask development server and Vite dev server are used for local development; run behind a
  production WSGI server and serve the built assets (`frontend/dist`) for production.
- The UI was verified through DOM/accessibility inspection and functional flows, not a pixel-level
  design review.
