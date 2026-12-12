# Hotel Management System

## Integrated Web-Based System Mockup and Prototype

**Course:** [Enter course and section]  
**Group:** [Enter group number]  
**Members:** [Enter member names]  
**Instructor:** [Enter instructor name]  
**Submission date:** 11 December 2026

<!-- page-break -->

## Executive Summary

The Hotel Management System (HMS) is a web-based prototype that integrates room inventory, guest reservations, front-desk operations, billing and payments, staff accounts, and housekeeping tasks. The system uses a React frontend, a Node.js HTTP API, and a MySQL relational database. The design centralizes operational records so that reservation, room, billing, payment, and housekeeping updates remain consistent across staff roles.

The prototype implements authenticated staff sessions, role-based access control (RBAC), server-side validation, relational constraints, optimistic revision checking, audit logging, rate limiting, TTL caching, and a background event queue with dead-letter handling. The cache and queue are dependency-free classroom adapters with the same responsibilities as Redis and RabbitMQ; production deployment should replace them with managed Redis and RabbitMQ services. UAT scores and test results must be completed from actual testing and must not be invented in this document.

## Contents

1. Chapter 1: Business Scenario and System Concept
2. Chapter 2: Integration Solution Design
3. Chapter 3: Actual System Implementation
4. Chapter 4: Scalability, Security, Governance, and Error Handling
5. Chapter 5: System Testing and Validation
6. Chapter 6: Case Study Analysis and Conclusion
7. Appendix A: UAT Survey Questionnaire
8. Appendix B: Database Test Evidence and Setup Guide

## Chapter 1: Business Scenario and System Concept

### 1.1 Problem statement

Hotels need to coordinate room availability, reservations, guest stays, payments, and cleaning work. Separate spreadsheets or paper records can create duplicate bookings, delayed room-status updates, billing mistakes, and limited visibility for managers. HMS provides a shared system of record for these connected operations.

### 1.2 Target users

- **Administrator:** manages users, room types, rooms, reports, and system records.
- **Front-desk staff:** checks room availability, creates reservations, checks guests in and out, and records payments.
- **Housekeeping staff:** views assigned tasks and updates room cleaning and maintenance status.

### 1.3 Integrated subsystems

1. **Reservation subsystem** — guest profiles, room assignment, stay dates, and booking status.
2. **Room inventory subsystem** — room types, rates, availability, occupancy, and maintenance status.
3. **Billing and payment subsystem** — bills, balances, payment records, and payment status.
4. **Housekeeping subsystem** — cleaning tasks, assigned staff, remarks, and room readiness.
5. **User and governance subsystem** — accounts, roles, sessions, audit logs, and operational reports.

### 1.4 Before-and-after workflow

**Before integration:** Staff checks a room list, searches a reservation record, updates a separate billing file, and contacts housekeeping manually when room status changes.

**After integration:** Front desk checks live room availability, creates a reservation, checks the guest in, generates or updates billing records, records payment, and allows housekeeping to update the shared room status from its role-specific workspace.

### 1.5 Housekeeping operational flow

The housekeeping flow follows the actual system behavior: checkout creates a pending cleaning task, housekeeping loads the latest shared room and task records, selects a room or task, records cleaning details, and saves one of three outcomes. An in-progress task sets the room to `Cleaning`, a completed task sets the room to `Available`, and a maintenance task sets the room to `Maintenance`. The updated flowchart is available at [`docs/housekeeping-flowchart.svg`](./housekeeping-flowchart.svg).

### 1.6 Admin operational flow

The Admin flow follows the implemented dashboard: after authentication, the administrator views live metrics and selects user management, room management, room-type management, reports, or revenue analytics. Changes are validated before being saved to MySQL and synchronized with the Frontdesk and Housekeeping dashboards. The updated flowchart is available at [`docs/admin-flowchart.svg`](./admin-flowchart.svg).

### 1.7 Frontdesk operational flow

The Frontdesk flow follows the implemented transaction sequence: room availability is checked before saving a reservation, reservation deposits and payment methods are recorded, guest identity and room readiness are verified during check-in, checkout marks the room dirty and creates a housekeeping task, and billing supports service charges, partial payments, and full settlement. The updated flowchart is available at [`docs/frontdesk-flowchart.svg`](./frontdesk-flowchart.svg).

### 1.8 Business Process Management (BPM)

The BPM shows how the three role-based subsystems coordinate one hotel transaction. Front Desk starts the reservation and guest operations, the HMS API validates and saves shared records, and Housekeeping receives the dirty-room task after checkout. Once cleaning is completed, the room becomes available and the updated status is visible to Front Desk, Admin, and reports. The BPM diagram is available at [`docs/bpm-hotel-operations.svg`](./bpm-hotel-operations.svg).

## Chapter 2: Integration Solution Design

### 2.1 Architecture

The prototype uses a hub-and-spoke arrangement. The Node.js API acts as the application hub. React role-based dashboards are the user-facing spokes, while MySQL is the central data store. Platform adapters provide caching, background events, rate limiting, and audit functions.

The updated layered architecture diagram is available at [`docs/system-architecture.svg`](./system-architecture.svg). It reflects the actual React role dashboards, Node.js API, MySQL persistence, JWT/RBAC controls, and local platform adapters.

The updated Level 1 Data Flow Diagram is available at [`docs/level-1-dfd.svg`](./level-1-dfd.svg). It reflects the implemented authentication and governance process, shared room and reservation records, bills and payments, service charges, housekeeping tasks, and report analytics.

```text
Admin dashboard       Front-desk dashboard       Housekeeping dashboard
        \                    |                         /
                 Node.js HMS API
        /                    |                         \
     Auth/RBAC       MySQL relational database       Platform adapters
                                                       |-- TTL cache
                                                       |-- Event queue/DLQ
                                                       |-- Rate limiter
                                                       |-- Audit log
```

### 2.2 Integration patterns

- **Request-response:** API calls handle login, room creation, reservations, check-in, payments, and room-status updates.
- **Publish-subscribe/event notification:** record updates publish typed events for background processing.
- **Optimistic concurrency:** the metadata revision prevents a stale browser session from overwriting newer hotel records.
- **Shared database integration:** related modules use normalized tables and foreign keys as a consistent source of truth.

### 2.3 Core process flow: reservation

1. Staff authenticates and receives an authenticated session and signed token.
2. The API validates the guest, room type, check-in date, and check-out date.
3. The API checks for overlapping active reservations.
4. The reservation and guest record are saved in MySQL.
5. The system records an audit event, invalidates cached snapshots, and publishes a reservation event.
6. The response returns the reservation identifier and status to the front end.

### 2.4 Core process flow: check-in and payment

1. Front desk enters a valid reservation identifier.
2. The API verifies the reservation and date rules.
3. The reservation becomes `In-House` and the assigned room becomes `Occupied`.
4. A payment is validated, recorded, and applied to the bill balance.
5. The action is audit logged and the shared dashboard cache is invalidated.

## Chapter 3: Actual System Implementation

### 3.1 Technology stack

| Layer | Technology | Use |
|---|---|---|
| Frontend | React 18 | Role-based dashboards and forms |
| API | Node.js HTTP server | Authentication, validation, and hotel operations |
| Database | MySQL 8/InnoDB | Persistent relational records |
| Authentication | HttpOnly session cookie and HS256 signed token | Authenticated requests |
| Password storage | bcryptjs, cost factor 12 | One-way password hashing |
| Platform adapters | `server/platform.cjs` | In-memory cache and queue/DLQ by default; optional Redis and RabbitMQ integrations when enabled |

### 3.2 Database design

The database contains `accounts`, `staff_members`, `sessions`, `room_types`, `rooms`, `guests`, `reservations`, `bills`, `payments`, `service_charges`, `housekeeping_tasks`, `audit_logs`, and `metadata`. Primary keys identify records, foreign keys preserve relationships, unique constraints prevent duplicate identifiers, and indexes support common room, reservation, payment, task, and session queries. The authoritative schema is [`server/schema.sql`](../server/schema.sql).

### 3.3 API operations

| Priority | # | Method | Endpoint | Description |
|---|---:|---|---|---|
| **Most important** | 1 | `POST` | `/api/auth/login` | Authenticate users and identify their roles |
| **Most important** | 2 | `GET` | `/api/auth/me` | Validate the current authenticated session and retrieve the user role |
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

The system does not expose separate `/api/users`, `/api/rooms/available`, `/api/checkout`, `/api/billing`, `/api/housekeeping/logs`, or `/api/reports` routes. These functions use the shared `GET /api/data` and `PATCH /api/data` endpoints, while date-aware room availability and report analytics are calculated from synchronized records in the frontend.

## Chapter 4: Scalability, Security, Governance, and Error Handling

### 4.1 Scalability & Performance (Module 7)

The system uses a bounded MySQL connection pool, TTL caching, request rate limiting, and revision checking to improve performance and prevent conflicting updates. Reservation, payment, checkout, and housekeeping changes are synchronized through the centralized Node.js API and MySQL database. Record updates can also be published to the platform event queue.

Redis and RabbitMQ are enabled in the local environment through `REDIS_ENABLED=true` and `RABBITMQ_ENABLED=true`. Redis provides shared caching and RabbitMQ provides event delivery. When either service is disabled or unavailable, the system automatically uses the in-memory fallback adapters, allowing the local prototype to continue running.

For production deployment, the system may use multiple Node.js instances behind a load balancer, Redis for shared caching, RabbitMQ workers for durable event delivery, database indexes and backups, centralized monitoring, and measured response-time and throughput results.

### 4.2 Security & Governance (Module 8)

The system applies the following security and governance controls:

- JWT authentication and HttpOnly, SameSite session cookies.
- Role-Based Access Control (RBAC) for Admin, Frontdesk, and Housekeeping users.
- bcrypt password hashing with cost factor 12. Legacy scrypt hashes are verified once and upgraded to bcrypt after successful login.
- Server-side validation and parameterized SQL queries.
- Audit logs for important authentication and hotel transactions.
- Data masking for email addresses, phone numbers, references, passwords, and tokens in audit details.
- Active and inactive account management.
- Foreign keys, unique constraints, and revision conflict detection for data integrity.
- Admin-only access to audit-log and platform-status records.

Before using real guest data, the deployment should add a retention schedule, privacy notice, access-review process, secret management, HTTPS, database backup policy, and centralized monitoring.

### 4.3 Error Handling & Monitoring (Module 12)

The API returns controlled HTTP errors for invalid input, unauthenticated access, forbidden roles, missing records, reservation conflicts, stale revisions, rate limits, and unexpected server failures. The frontend displays user-facing success and error notifications without exposing sensitive server details.

Background events are retried up to three times. Events that continue to fail are placed in a dead-letter queue (DLQ). The following endpoints provide operational monitoring:

- `GET /api/health` checks backend and MySQL availability.
- `GET /api/platform/status` shows cache entries, queued events, dead-letter messages, audit events, and Redis/RabbitMQ integration status for Admin users.

Important actions are recorded in audit logs, while sensitive values are masked before storage. The platform adapter and its fallback behavior are implemented in [`server/platform.cjs`](../server/platform.cjs).

## Chapter 5: System Testing and Validation

### 5.1 Ten-test database and integration matrix

| ID | Test case | Expected result | Actual result | Status |
|---|---|---|---|---|
| DB01 | Connect to MySQL and load schema | Database connects and required tables exist | To be recorded | Pending |
| DB02 | Insert a valid room | Room is saved successfully | To be recorded | Pending |
| DB03 | Insert a duplicate room number | Unique constraint rejects duplicate | To be recorded | Pending |
| DB04 | Insert reservation with valid guest and room | Reservation is saved | To be recorded | Pending |
| DB05 | Insert reservation with invalid guest ID | Foreign key rejects record | To be recorded | Pending |
| DB06 | Create overlapping active reservation | API rejects booking with conflict response | To be recorded | Pending |
| DB07 | Check in a valid reservation | Reservation becomes In-House and room becomes Occupied | To be recorded | Pending |
| DB08 | Record valid payment | Payment is saved and bill balance updates | To be recorded | Pending |
| DB09 | Attempt unauthorized role action | API returns 403 Forbidden | To be recorded | Pending |
| DB10 | Submit stale revision update | API returns 409 Conflict and preserves newer data | To be recorded | Pending |

### 5.2 UAT procedure

At least 15 respondents must interact with the working prototype before answering the survey in [`uat-survey.md`](./uat-survey.md). The team must export the anonymous responses, calculate the means for Questions 2–5, 6–9, and 10–12, identify low ratings, group open-ended feedback into themes, and document the fixes applied. Do not enter results until responses have been collected.

| Section | Questions | Mean score | Respondent count | Interpretation |
|---|---|---:|---:|---|
| Usability and UI/UX | 2–5 | To be calculated | To be collected | To be written from actual results |
| Integration and functionality | 6–9 | To be calculated | To be collected | To be written from actual results |
| Performance and reliability | 10–12 | To be calculated | To be collected | To be written from actual results |

### 5.3 Bug and feedback log

| Issue or theme | Evidence/count | Fix or response | Status |
|---|---|---|---|
| Complete from actual UAT responses | To be collected | To be decided | Pending |

## Chapter 6: Case Study Analysis and Conclusion

### 6.1 Current strengths

HMS demonstrates integrated hotel operations through shared relational records, role-specific access, reservation conflict validation, billing and payment updates, housekeeping status changes, and reporting. The system also demonstrates basic governance through audit logs, controlled permissions, and data-integrity constraints.

### 6.2 Current limitations

The cache and message queue use local adapters by default, with optional Redis and RabbitMQ integrations controlled through environment flags. UAT scores, database test outcomes, screenshots, and performance measurements must be supplied from actual project execution. The prototype is intended for a single hotel branch and does not process real online payments.

### 6.3 Recommendations

1. Configure Redis and RabbitMQ with production credentials, durable queues, access control, and monitoring.
2. Add production HTTPS, secret management, centralized logs, monitoring, and automated backups.
3. Complete the 10-test matrix and UAT survey with actual evidence, including Redis and RabbitMQ availability tests.
4. Add a guest-facing booking portal and a real payment gateway only after privacy and security review.

## Appendix A: UAT Survey Questionnaire

Use the complete questionnaire in [`docs/uat-survey.md`](./uat-survey.md). It contains the role question, 1–5 Likert-scale questions, and open-ended feedback questions for anonymous testing.

## Appendix B: Database Test Evidence and Setup Guide

Run the backend with `npm run server`, start the React frontend with `npm start`, and use MySQL Workbench to inspect the configured database. Record screenshots of the schema, representative rows, successful tests, rejected invalid operations, and the UAT charts. Do not include guest names, contact details, passwords, or other personal information in the submission evidence.

The primary implementation files are [`server/server.cjs`](../server/server.cjs), [`server/platform.cjs`](../server/platform.cjs), [`server/schema.sql`](../server/schema.sql), and [`src/App.test.js`](../src/App.test.js).
