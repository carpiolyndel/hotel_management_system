# Hotel Management System

A web-based hotel management system for managing rooms, guests, reservations, billing, payments, and housekeeping operations.

## System Features

- Role-based login for Admin, Frontdesk, and Housekeeping staff
- Room and room-type management
- Guest and reservation management
- Check-in and check-out processing
- Deposit, partial payment, full payment, and billing records
- Additional service charges for laundry and extra beds
- Housekeeping tasks and room status updates
- Reports and live analytics for reservations, revenue, occupancy, payments, and housekeeping
- A4-ready analytics report printing
- JWT authentication, RBAC permissions, bcrypt password hashing, audit logs, and data masking

## Technology Stack

- React frontend
- Node.js backend API
- MySQL 8.0+ database
- Optional Redis cache integration
- Optional RabbitMQ event integration
- MySQL Workbench for database administration

## Requirements

- Node.js 22.13 or newer
- npm
- MySQL Server 8.0 or newer
- MySQL Workbench is optional but recommended for viewing the database

## Installation

1. Open a terminal in the project folder.
2. Install the dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root. Use [.env.example](./.env.example) as a guide and set the MySQL credentials:

   ```env
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=your_mysql_password
   MYSQL_DATABASE=hotel_management
   HMS_JWT_SECRET=change-this-secret
   ```

   Keep `.env` private. It must not be uploaded to GitHub.

Redis and RabbitMQ are optional. Keep `REDIS_ENABLED=false` and `RABBITMQ_ENABLED=false` for the default in-memory local mode. To enable them, install and start the services, then set the corresponding flags to `true` in `.env`. If either service is unavailable, the backend automatically falls back to the in-memory adapter.

## Running the System

Start the backend in the first terminal:

```bash
npm run server
```

Start the React frontend in a second terminal:

```bash
npm start
```

Open the application at:

```text
http://localhost:3000
```

The frontend sends API requests to the backend at `http://127.0.0.1:3001`.

For a production build:

```bash
npm run build
npm run server
```

Then open `http://127.0.0.1:3001`.

## Initial Accounts

On a new database, the system creates these accounts:

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Frontdesk | `frontdesk` | `frontdesk123` |
| Housekeeping | `housekeeping` | `housekeeping123` |

Change default passwords before using the system with real data.

## Database Tables

The system uses these main tables:

`accounts`, `staff_members`, `sessions`, `audit_logs`, `room_types`, `rooms`, `guests`, `reservations`, `bills`, `payments`, `service_charges`, and `housekeeping_tasks`.

The schema is defined in [server/schema.sql](./server/schema.sql).

## Useful Commands

```bash
npm start       # Start the frontend
npm run server  # Start the backend
npm run build   # Create a production build
npm test        # Run frontend tests
```

## Important Notes

- Start MySQL before starting the backend.
- The backend creates the database tables when the system is initialized.
- All transactions are saved in MySQL and shared by the Admin, Frontdesk, and Housekeeping dashboards.
- Do not commit `.env`, passwords, or other sensitive credentials.
