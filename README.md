# Hotel management system

## Capstone documentation

- Final mini-capstone: [editable Word document](./docs/final-mini-capstone.docx) · [Markdown source](./docs/final-mini-capstone.md)
- Case study: [editable Word document](./docs/case-study.docx) · [Markdown source](./docs/case-study.md)
- UAT survey: [editable Word document](./docs/uat-survey.docx) · [Markdown source](./docs/uat-survey.md)

The case study distinguishes implemented features from planned assignment requirements. It does not claim UAT findings, performance measurements, external Redis, or external RabbitMQ where these are not present in the current implementation.

Regenerate the Word files from the Markdown sources with `powershell -ExecutionPolicy Bypass -File tools/create-documents.ps1`.

React frontend with a Node.js API and a MySQL 8.0+ database, accessible through MySQL Workbench. Requires Node.js 22.13 or newer and a running MySQL server. Workbench is the database management app; the backend connects to MySQL Server.

## Run locally

Install dependencies with `npm install`. A local `.env` file is prepared. Set `MYSQL_USER` and `MYSQL_PASSWORD` to the credentials you use in Workbench. For a fresh checkout, copy [.env.example](./.env.example) to `.env` first. The password is kept local and `.env` is excluded from Git.

Default connection: `127.0.0.1:3306`, username `root`, database `hotel_management_app`. The configured MySQL account needs permission to create this database and tables. If using a restricted account, have your database administrator create the schema and grant the required access first.

**If you already used the SQLite version**, stop the old backend and import your data **before starting the MySQL backend for the first time**:

```powershell
npm run db:import-sqlite
```

This reads the existing SQLite file, preserves records and password hashes, and writes to the configured MySQL database. It refuses to overwrite a populated database. Existing SQLite files are retained. Sessions are not imported, so sign in again. To choose another source file, run `npm run db:import-sqlite -- "C:/path/to/hotel.sqlite"`.

Then start the backend:

```powershell
npm run server
```

On a fresh database, the server creates the schema, seeds sample hotel data, and creates the Admin login `admin` with password `admin123`. It also creates `FD-001` (Frontdesk) and `HK-001` (Housekeeping) with generated passwords printed in the terminal. Log in with the username and password; the backend identifies the account role automatically and redirects the user to the appropriate dashboard. New users created by Admin sign in using the username and password entered in **Add User**. A database imported from SQLite uses your existing app login credentials.

In a second terminal:

```powershell
npm start
```

Open http://localhost:3000. The development server proxies API requests to port 3001. Restart it if it was already running when the proxy configuration changed.

Alternatively, run `npm run build` and then `npm run server`; open http://127.0.0.1:3001 to serve the built app and API together.

## Configuration

The backend loads `.env` automatically. Connection variables are `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE`. Put passwords containing `#` or spaces in double quotes. Process environment variables take priority over `.env`.

Other variables: `PORT` (default 3001), `HOST` (default 127.0.0.1), `HMS_SECURE_COOKIE=true` for HTTPS deployments. Before first run you may set `HMS_ADMIN_PASSWORD`, `HMS_FRONTDESK_PASSWORD`, and `HMS_HOUSEKEEPING_PASSWORD` to choose initial app passwords. Changing them after initialization does not reset existing accounts. App passwords are separate from your MySQL password.

## Open in MySQL Workbench

1. Open your local MySQL connection using the same host, port, username and password configured in `.env`.
2. Start the backend or run the SQLite import, then refresh **SCHEMAS** and expand **hotel_management** (or your configured database name).
3. Under **Views**, right-click `rooms`, `reservations`, `bills` or `housekeeping_tasks` and select **Select Rows - Limit 1000**.

Example queries:

```sql
USE hotel_management;
SELECT * FROM rooms;
SELECT * FROM reservations;
SELECT * FROM bills;
SELECT * FROM housekeeping_tasks;
```

The application stores hotel records in normalized relational tables: `accounts`, `staff_members`, `sessions`, `room_types`, `rooms`, `guests`, `reservations`, `bills`, `payments`, `service_charges`, and `housekeeping_tasks`. `metadata` stores the revision counter. Use the app to change hotel records so validation and revision checks run. [server/schema.sql](./server/schema.sql) contains the schema definition.

## Capstone security, governance, and scalability features

The prototype now includes dependency-free platform adapters in [server/platform.cjs](./server/platform.cjs):

- TTL response caching for dashboard snapshots, with cache invalidation after writes;
- background event processing with three attempts and a dead-letter queue (DLQ) for failed events;
- per-client rate limiting (`120` requests per minute by default);
- signed HS256 bearer tokens in addition to the HttpOnly session cookie;
- audit records for login, data updates, room creation, reservations, payments, and room-status changes;
- Admin-only `/api/platform/status` and `/api/audit-logs` endpoints.

These are runnable local prototype adapters that mirror Redis and RabbitMQ boundaries without requiring extra services during a classroom demo. A production deployment should replace them with Redis and RabbitMQ clients, move `HMS_JWT_SECRET` to a secret manager, enable `HMS_SECURE_COOKIE=true` behind HTTPS, and add monitoring/retention policies. Passwords are now hashed with `bcryptjs` at cost factor 12. Existing legacy scrypt hashes are verified once and upgraded to bcrypt after a successful login.

## Persistence and access

Rooms, reservations, bills, housekeeping tasks, room types, users, report history, and each account's profile are stored in MySQL. Existing browser-only data is not automatically imported. Passwords use bcrypt; sessions use HttpOnly cookies with server-side expiration. Admin manages users and room details; Frontdesk manages reservations, billing and operational room status; Housekeeping manages tasks and cleaning status.

Saves affecting multiple lists are submitted together in a transaction. A revision check rejects writes based on stale records, and overlapping active reservations are rejected on the server. Reload the page to fetch the latest records; this discards unconfirmed local changes. Other sessions' changes appear after reloading. If a save fails, further writes and sign-out remain blocked until reload, and closing the page prompts about unsaved changes.

Back up MySQL using Workbench's **Server > Data Export** or `mysqldump`. Deploy behind HTTPS and configure secure cookies before exposing real guest data.

## Verification

`npm run test:server` starts a disposable MySQL instance, exercises authentication, role permissions, atomic saves, booking conflicts, stale updates, persistence and Workbench views, then removes its test data. It uses the installed MySQL Server binary; set `MYSQL_TEST_SERVER_BINARY` if needed. To use a configured running MySQL server instead, set `HMS_TEST_USE_CONFIGURED_MYSQL=true`; tests create and drop a uniquely named `hms_test_*` database, and never use your app database.

`npm test -- --watchAll=false` runs frontend tests. `npm run build` builds the frontend.

API: `GET /api/health`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/data`, and `PATCH /api/data`. Data writes take `{ "revision": number, "data": { "collection-key": [...] } }` and require an authenticated session.
