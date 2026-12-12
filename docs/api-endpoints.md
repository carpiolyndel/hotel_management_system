# Hotel Management System API Endpoints

The following endpoints are implemented in the current backend. The most important hotel operations are listed first, followed by supporting system endpoints.

## API Endpoint List

| Priority | # | Method | Endpoint | Description |
|---|---:|---|---|---|
| **Most important** | 1 | `POST` | `/api/auth/login` | Authenticate users and identify their roles |
| **Most important** | 2 | `GET` | `/api/auth/me` | Validate the current session and retrieve the user role |
| **Most important** | 3 | `GET` | `/api/data` | Retrieve shared rooms, reservations, bills, payments, users, and housekeeping records |
| **Most important** | 4 | `PATCH` | `/api/data` | Save synchronized system records to MySQL |
| **Most important** | 5 | `POST` | `/api/rooms` | Add a new hotel room |
| **Most important** | 6 | `POST` | `/api/reservations` | Create a guest reservation |
| **Most important** | 7 | `PATCH` | `/api/reservations/:id/status` | Update reservation status, including checkout and automatic housekeeping task creation |
| **Most important** | 8 | `POST` | `/api/checkin` | Record guest check-in and update the assigned room to Occupied |
| **Most important** | 9 | `POST` | `/api/reservations/:id/service-charges` | Add laundry or extra-bed charges to the guest bill |
| **Most important** | 10 | `POST` | `/api/payments` | Record deposit, partial, or full payment and update bill status |
| **Most important** | 11 | `PATCH` | `/api/rooms/:id/status` | Update room status after housekeeping, such as Cleaning, Available, or Maintenance |
| **Supporting** | 12 | `POST` | `/api/auth/logout` | Invalidate the current session and log the user out |
| **Supporting** | 13 | `GET` | `/api/health` | Check whether the backend and MySQL service are available |
| **Supporting** | 14 | `GET` | `/api/audit-logs` | Retrieve administrative audit records; Admin only |
| **Supporting** | 15 | `GET` | `/api/platform/status` | View cache, queue, dead-letter, rate-limit, and audit status; Admin only |

## Implementation Note

The system does not expose separate `/api/users`, `/api/rooms/available`, `/api/checkout`, `/api/billing`, `/api/housekeeping/logs`, or `/api/reports` routes. These functions use the shared `GET /api/data` and `PATCH /api/data` endpoints. Date-aware room availability and report analytics are calculated from synchronized records in the frontend.

The backend implementation is in [`server/server.cjs`](../server/server.cjs), and the database structure is in [`server/schema.sql`](../server/schema.sql).
