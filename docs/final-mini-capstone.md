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

## Chapter 2: Integration Solution Design

### 2.1 Architecture

The prototype uses a hub-and-spoke arrangement. The Node.js API acts as the application hub. React role-based dashboards are the user-facing spokes, while MySQL is the central data store. Platform adapters provide caching, background events, rate limiting, and audit functions.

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
| Platform adapters | `server/platform.cjs` | Cache, queue/DLQ, rate limiting, and token signing |

### 3.2 Database design

The database contains `accounts`, `staff_members`, `sessions`, `room_types`, `rooms`, `guests`, `reservations`, `bills`, `payments`, `service_charges`, `housekeeping_tasks`, `audit_logs`, and `metadata`. Primary keys identify records, foreign keys preserve relationships, unique constraints prevent duplicate identifiers, and indexes support common room, reservation, payment, task, and session queries. The authoritative schema is [`server/schema.sql`](../server/schema.sql).

### 3.3 API operations

| Endpoint | Purpose | Authorized roles |
|---|---|---|
| `POST /api/auth/login` | Authenticate staff | Public login endpoint |
| `GET /api/auth/me` | Read current role | Authenticated users |
| `GET /api/data` | Load shared hotel data | Authenticated users |
| `PATCH /api/data` | Save synchronized records | Authenticated users; user management is Admin-only |
| `POST /api/rooms` | Add a room | Admin |
| `POST /api/reservations` | Create a reservation | Admin, Frontdesk |
| `POST /api/checkin` | Check a guest in | Admin, Frontdesk |
| `POST /api/payments` | Record payment | Admin, Frontdesk |
| `PATCH /api/rooms/:id/status` | Update room status | Admin, Housekeeping |
| `GET /api/audit-logs` | Review recent audit records | Admin |

## Chapter 4: Scalability, Security, Governance, and Error Handling

### 4.1 Scalability and performance

The prototype uses a TTL cache for dashboard snapshots, invalidates cached data after writes, and uses a bounded MySQL connection pool. Record updates publish background events. Failed event handlers are retried up to three times; messages that continue to fail are placed in the dead-letter queue (DLQ). The adapter is implemented in [`server/platform.cjs`](../server/platform.cjs).

For production, the in-memory TTL cache should be replaced with Redis, and the in-memory event queue should be replaced with RabbitMQ. A production deployment should also add multiple Node.js instances behind a load balancer, database backups, monitoring, and measured response-time and throughput results.

### 4.2 Security

- Authenticated requests require a valid server-side session or signed bearer token.
- Passwords are hashed with bcryptjs at cost factor 12. Legacy scrypt hashes are verified once and upgraded to bcrypt after a successful login.
- Session cookies are HttpOnly and SameSite Strict; `HMS_SECURE_COOKIE=true` adds the Secure flag for HTTPS deployment.
- RBAC is enforced on the server, not only in the user interface.
- SQL statements use parameterized queries.
- Audit details redact email addresses, phone/contact values, references, passwords, and tokens before storage.
- Request validation returns controlled 400-series errors.
- Rate limiting returns HTTP 429 after the configured request threshold.

### 4.3 Governance

Governance controls include role ownership, active/inactive accounts, audit records, foreign-key integrity, revision conflict detection, and an Admin-only audit-log endpoint. Before handling real guest data, the deployment should add a retention schedule, privacy notice, access-review process, secret management, HTTPS, database backup policy, and centralized monitoring.

### 4.4 Error handling

The API returns meaningful status codes for invalid input, unauthenticated access, forbidden roles, missing records, booking conflicts, stale revisions, rate limits, and unexpected server failures. The client displays user-facing success or error notifications. The event adapter uses retry attempts and a DLQ for background failures.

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

The cache and message queue are local prototype adapters rather than external Redis and RabbitMQ services. UAT scores, database test outcomes, screenshots, and performance measurements must be supplied from actual project execution. The prototype is intended for a single hotel branch and does not process real online payments.

### 6.3 Recommendations

1. Replace the local cache and queue adapters with external Redis and RabbitMQ services for production.
2. Add production HTTPS, secret management, centralized logs, monitoring, and automated backups.
3. Complete the 10-test matrix and UAT survey with actual evidence.
4. Add a guest-facing booking portal and a real payment gateway only after privacy and security review.

## Appendix A: UAT Survey Questionnaire

Use the complete questionnaire in [`docs/uat-survey.md`](./uat-survey.md). It contains the role question, 1–5 Likert-scale questions, and open-ended feedback questions for anonymous testing.

## Appendix B: Database Test Evidence and Setup Guide

Run the backend with `npm run server`, start the React frontend with `npm start`, and use MySQL Workbench to inspect the configured database. Record screenshots of the schema, representative rows, successful tests, rejected invalid operations, and the UAT charts. Do not include guest names, contact details, passwords, or other personal information in the submission evidence.

The primary implementation files are [`server/server.cjs`](../server/server.cjs), [`server/platform.cjs`](../server/platform.cjs), [`server/schema.sql`](../server/schema.sql), and [`src/App.test.js`](../src/App.test.js).
