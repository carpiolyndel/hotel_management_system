# Hotel Management System

## Database Project Report

### Fundamentals of Database Project

**Group number:** [Enter group number]  
**Group members:** [Enter all member names]  
**Course:** [Enter course and section]  
**Instructor:** [Enter instructor name]  
**Submission date:** 11 December 2026

<!-- page-break -->

### Contents

1. Project background, problem, objectives, scope, and limitations
2. Database design: business rules, ERD, and relationships
3. Normalization, relational schema, constraints, and data dictionary
4. SQL queries, database outputs, and testing
5. Conclusion, recommendations, references, and appendices

> Complete the bracketed course and group details before submission. Add screenshots of actual database query results after running them in MySQL Workbench or phpMyAdmin.

> **Evidence note:** This report describes the database schema and project files that were inspected. Test results and database query output should be added only after they have been run and recorded.

## Executive Summary

The Hotel Management System database is designed to organize hotel records for rooms, guests, reservations, staff, billing, payments, services, and housekeeping. It uses MySQL tables connected by primary and foreign keys. The design applies normalization to reduce unnecessary duplication and uses constraints to protect data integrity. This report presents the database requirements, ERD, relational schema, normalization, data dictionary, SQL examples, and database test plan.
## Chapter 1: Introduction and Project Scope

### 1.1 Background of the study

Hotels maintain information about rooms, guests, reservations, staff, payments, and housekeeping. When these records are kept in separate logbooks or spreadsheets, information may be duplicated, become outdated, or be difficult to retrieve. A relational database can organize these records into related tables and provide a consistent source of information for hotel operations.

### 1.2 Statement of the problem

The project addresses the difficulty of keeping hotel records organized and connected. Manual or duplicated records can contribute to booking conflicts, missing guest information, billing errors, and delays in finding room or housekeeping status. The database is designed to store these related records and enforce key relationships and constraints.

### 1.3 Objectives

**General objective:** Design and implement a MySQL database for a Hotel Management System that organizes hotel records and demonstrates core database concepts.

**Specific objectives:**

1. Identify the entities, attributes, and relationships required for hotel operations.
2. Create an ERD and relational schema with primary keys and foreign keys.
3. Normalize the design through Third Normal Form (3NF) where applicable.
4. Implement tables, data types, indexes, and integrity constraints in MySQL.
5. Write SQL queries to retrieve room, reservation, billing, payment, and housekeeping information.

### 1.4 Scope and limitations

The database covers staff accounts and profiles, room types, rooms, guests, reservations, bills, payments, service charges, housekeeping tasks, and a metadata revision record. It supports relational queries across these entities. The project is limited to a single hotel branch. It does not include direct online guest booking, external booking-site connections, or real payment processing. Availability date-overlap checking is handled by application logic; the schema's foreign keys alone do not prevent overlapping reservation dates.

### 1.5 Target users

The database supports records used by hotel administrators, front-desk staff, and housekeeping staff. Their operational tasks help define the data each entity must store; this report focuses on the database structure and SQL operations.

## Chapter 2: Database Design and Implementation

### 2.1 Database environment

The project uses MySQL as its relational database management system and InnoDB for table storage, transactions, and foreign-key support. MySQL Workbench or phpMyAdmin may be used to inspect the schema and run SQL queries. The authoritative table definitions are in [`server/schema.sql`](../server/schema.sql).
### 2.2 Entity relationship diagram

```mermaid
erDiagram
  ACCOUNTS ||--o{ SESSIONS : has
  ACCOUNTS ||--o| STAFF_MEMBERS : maps_to
  STAFF_MEMBERS ||--o{ RESERVATIONS : creates
  GUESTS ||--o{ RESERVATIONS : books
  ROOM_TYPES ||--o{ ROOMS : classifies
  ROOMS ||--o{ RESERVATIONS : assigned_to
  RESERVATIONS ||--o| BILLS : billed_by
  BILLS ||--o{ PAYMENTS : receives
  STAFF_MEMBERS ||--o{ PAYMENTS : records
  RESERVATIONS ||--o{ SERVICE_CHARGES : incurs
  ROOMS ||--o{ HOUSEKEEPING_TASKS : serviced_by
  STAFF_MEMBERS ||--o{ HOUSEKEEPING_TASKS : performs
```

**Figure 1.** Entity relationships from `server/schema.sql`. Primary identifiers are shown in the data dictionary; foreign keys enforce the relationships at the database layer.

### 2.3 Data dictionary

| Table | Primary key | Foreign keys | Purpose |
|---|---|---|---|
| `accounts` | `account_id` | — | Login name, role, password salt/hash, active status |
| `sessions` | `token` | `account_id` → `accounts` | Hashed session token and expiration |
| `staff_members` | `staff_id` | `account_id` → `accounts` | Staff identity and department |
| `room_types` | `room_type_id` | — | Room class, base rate, and capacity |
| `rooms` | `room_id` | `room_type_id` → `room_types` | Room number, rate, and status |
| `guests` | `guest_id` | — | Guest identity and contact details |
| `reservations` | `reservation_id` | `guest_id`, `room_id`, `created_by` | Stay dates, guest counts, status, and payment details |
| `bills` | `bill_id` | `reservation_id` → `reservations` | Room/service totals, amount due, and bill status |
| `payments` | `payment_id` | `bill_id`, `recorded_by` | Payment amount, method, status, and reference |
| `service_charges` | `charge_id` | `reservation_id` → `reservations` | Additional guest charges |
| `housekeeping_tasks` | `task_id` | `room_id`, `staff_id` | Assigned cleaning/service work and status |
| `metadata` | `id` | — | Shared data revision counter |

### 2.3.1 Normalization

The following walkthrough describes the implemented design in `server/schema.sql`; it does not claim that a legacy unnormalized dataset was migrated.

| Form | Design decision |
|---|---|
| UNF | A single booking sheet could repeat guest, room, room type, staff, and payment details or pack multiple payments in one field. This is an example of a possible unnormalized source, not an implemented table. |
| 1NF | Each field stores a single value. Guest, room, reservation, bill, payment, and service-charge records are separate rows. |
| 2NF | Tables use single-column primary keys, so non-key fields depend on the complete key. Payment details are stored in `payments`, not on a composite reservation/payment key. |
| 3NF | Room type details live in `room_types`, staff details in `staff_members`, and guest details in `guests`. `rooms` and `reservations` reference those entities with foreign keys. |
| Higher forms | No higher normal form is claimed. Bill totals are retained as operational values and maintained by application transaction logic. |

### 2.3.2 Relational schema and constraints

Primary and foreign keys are listed in the data dictionary. [`server/schema.sql`](../server/schema.sql) is the complete executable schema. It defines InnoDB tables, unique usernames and room numbers, required fields, monetary and date types, role checks, and foreign-key update/delete behavior. A bill is unique per reservation. Reservation date-overlap validation is handled outside the relational constraints because a foreign key cannot express a date-range conflict rule.

**Relational schema notation** (PK underlined conceptually; FK arrows indicate references):

- `ACCOUNTS(account_id PK, username UNIQUE, role, salt, password_hash, active)`
- `SESSIONS(token PK, account_id FK → ACCOUNTS.account_id, expires)`
- `STAFF_MEMBERS(staff_id PK, account_id UNIQUE FK → ACCOUNTS.account_id, first_name, last_name, email, phone, department, status)`
- `ROOM_TYPES(room_type_id PK, type_name, description, base_rate, capacity)`
- `ROOMS(room_id PK, room_number UNIQUE, room_type_id FK → ROOM_TYPES.room_type_id, room_rate, status)`
- `GUESTS(guest_id PK, first_name, last_name, email, phone, id_type, id_number)`
- `RESERVATIONS(reservation_id PK, guest_id FK → GUESTS.guest_id, room_id FK → ROOMS.room_id, created_by FK → STAFF_MEMBERS.staff_id, check_in, check_out, adults, children, agreed_amount, deposit, deposit_paid_at, payment_method, payment_status, payment_reference, requests, status, checked_in_at, checked_out_at)`
- `BILLS(bill_id PK, reservation_id UNIQUE FK → RESERVATIONS.reservation_id, room_total, service_total, total_amount, amount_due, status, due_date, paid_at, payment_method)`
- `PAYMENTS(payment_id PK, bill_id FK → BILLS.bill_id, recorded_by FK → STAFF_MEMBERS.staff_id, amount, payment_method, payment_status, reference_number, failure_reason, paid_at)`
- `SERVICE_CHARGES(charge_id PK, reservation_id FK → RESERVATIONS.reservation_id, service_name, unit_price, quantity, amount)`
- `HOUSEKEEPING_TASKS(task_id PK, room_id FK → ROOMS.room_id, staff_id FK → STAFF_MEMBERS.staff_id, task_type, task_date, status, remarks, started_at, completed_at)`
- `METADATA(id PK, revision)`

### 2.3.3 Business rules

- A room belongs to one room type; a room type can describe many rooms.
- A reservation references one guest, one room, and the staff member who created it.
- Check-out must follow check-in. The application validates stay dates and checks for overlap; date-range overlap is not enforced by a foreign key.
- A reservation has at most one bill; a bill can have multiple payment records.
- A payment and housekeeping task reference an existing staff member.
- Account roles are limited to Admin, Frontdesk, and Housekeeping by a database CHECK constraint.
- Referenced rooms and staff cannot be deleted while restricted foreign-key references remain.

### 2.3.4 Sample records and database evidence

The application seeds room types and rooms when MySQL is initialized. Guest and transaction records are created through the application. The former empty browser-data template is archived under `backup/legacy-files/seed.json` and is not sample SQL output. Initialize the database using `README.md`, run the queries in Appendix B, and capture the Workbench result grid. No live database rows or query screenshots were supplied, so none are fabricated here.

### 2.3.5 Field definitions

The complete field names, MySQL types, nullability, defaults, constraints, and relationships are listed in Appendix A and implemented in [`server/schema.sql`](../server/schema.sql). Identifiers use integer, bigint, or bounded character keys; monetary values use `DECIMAL(12,2)`; stay/task dates use `DATE`; event times use `DATETIME`; and free-text requests/remarks use `TEXT`. Foreign keys restrict deletion where it could break transaction history and cascade account/session cleanup where appropriate.

### 2.4 Database setup

Refer to the repository [README](../README.md) for local MySQL configuration and database initialization. After initializing the database, use MySQL Workbench or phpMyAdmin to inspect tables, constraints, and query results.
## Chapter 3: Database Testing

The following test cases focus on database structure, relationships, constraints, and query behavior. They are a test plan; results must be completed after running each case against the local MySQL database.

| ID | Database test | Expected result | Actual result | Status |
|---|---|---|---|---|
| DB-01 | Create the schema using `server/schema.sql` | All defined tables are created without SQL errors | Not run | Pending |
| DB-02 | Insert a room type and a room that references it | Both rows are stored and the room's foreign key resolves | Not run | Pending |
| DB-03 | Insert a room with a nonexistent room type | Foreign-key constraint rejects the row | Not run | Pending |
| DB-04 | Insert a second room with an existing room number | UNIQUE constraint rejects the duplicate | Not run | Pending |
| DB-05 | Insert a reservation with a nonexistent guest or room | Foreign-key constraint rejects the row | Not run | Pending |
| DB-06 | Insert a bill for a reservation, then attempt a second bill | First insert succeeds; UNIQUE reservation constraint rejects the second | Not run | Pending |
| DB-07 | Insert multiple payments for one bill | Both payment rows can reference the same bill | Not run | Pending |
| DB-08 | Query reservations joined to guests and rooms | Each result row shows its linked guest and room | Not run | Pending |
| DB-09 | Delete a referenced room or staff record | RESTRICT behavior prevents deletion when dependent records exist | Not run | Pending |
| DB-10 | Query a bill with no payment using the provided LEFT JOIN | Bill appears with NULL payment fields | Not run | Pending |

## Chapter 4: Conclusion and Recommendations

The proposed Hotel Management System database organizes related hotel data into separate but connected MySQL tables. Primary keys uniquely identify records, foreign keys link related entities, and constraints protect important rules such as unique usernames, unique room numbers, and one bill per reservation. The normalized design supports guest and room reservations, payments, service charges, staff accounts, and housekeeping records.

The project demonstrates core Fundamentals of Database concepts: relational modeling, ERD design, primary and foreign keys, normalization through 3NF, data types, constraints, and SQL joins. Before final submission, the group should initialize the database, execute the listed SQL queries and database tests, and attach genuine output screenshots. Recommendations for future database work include adding indexes only where query patterns justify them and validating reservation date conflicts within a transaction so concurrent bookings cannot create overlapping stays.
## References

- Hotel Management System project files, `README.md` and `server/schema.sql` (database setup and schema documentation).
- MySQL 8.0 Reference Manual, *CREATE TABLE Statement* and *InnoDB and the ACID Model*, https://dev.mysql.com/doc/refman/8.0/en/.

## Appendix A: Data dictionary

The definitions below follow the implemented `server/schema.sql`. `PK` means primary key; `FK` means foreign key. Unless marked nullable, fields are `NOT NULL`. `AUTO_INCREMENT` fields are generated by MySQL. Monetary fields use Philippine pesos in the prototype's interface; the database stores numeric amounts without a currency symbol.

### A.1 `accounts` — staff login and access role

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `account_id` | `VARCHAR(100)` | PK | Unique account identifier. |
| `username` | `VARCHAR(255)` | UNIQUE | Login name. |
| `role` | `VARCHAR(30)` | CHECK: Admin, Frontdesk, Housekeeping | Role used for access control. |
| `salt` | `CHAR(32)` | | Salt used when deriving the password hash. |
| `password_hash` | `CHAR(128)` | | Stored derived password value; plain-text passwords are not stored. |
| `active` | `TINYINT(1)` | DEFAULT 1 | Whether the account is enabled. |

### A.2 `sessions` — authenticated sessions

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `token` | `CHAR(64)` | PK | Hashed session token identifier. |
| `account_id` | `VARCHAR(100)` | FK → `accounts.account_id` | Account that owns the session. |
| `expires` | `BIGINT` | INDEX `idx_sessions_expires` | Session expiration time stored as a Unix timestamp. |

### A.3 `staff_members` — staff profile

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `staff_id` | `VARCHAR(30)` | PK | Staff identifier. |
| `account_id` | `VARCHAR(100)` | UNIQUE, FK → `accounts.account_id` | Linked login account; UNIQUE enforces at most one staff profile per account. |
| `first_name` | `VARCHAR(100)` | | Staff first name. |
| `last_name` | `VARCHAR(100)` | | Staff last name. |
| `email` | `VARCHAR(255)` | UNIQUE | Staff email address. |
| `phone` | `VARCHAR(60)` | DEFAULT empty | Staff contact number. |
| `department` | `VARCHAR(40)` | | Department or assigned work area. |
| `status` | `VARCHAR(30)` | DEFAULT `Active` | Staff employment/status label. |

### A.4 `room_types` — room categories

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `room_type_id` | `INT` | PK | Room category identifier. |
| `type_name` | `VARCHAR(100)` | UNIQUE | Category name. |
| `description` | `VARCHAR(255)` | DEFAULT empty | Short description of the category. |
| `base_rate` | `DECIMAL(12,2)` | DEFAULT 0 | Standard rate for the category. |
| `capacity` | `INT` | DEFAULT 2 | Maximum guest capacity. |

### A.5 `rooms` — physical room inventory

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `room_id` | `INT` | PK, AUTO_INCREMENT | Internal room identifier. |
| `room_number` | `VARCHAR(20)` | UNIQUE | Hotel room number. |
| `room_type_id` | `INT` | FK → `room_types.room_type_id` | Category assigned to the room. |
| `room_rate` | `DECIMAL(12,2)` | DEFAULT 0 | Rate for this specific room. |
| `status` | `VARCHAR(30)` | DEFAULT `Available`; indexed | Current operating status, such as Available, Occupied, Dirty, or Under Maintenance. |

### A.6 `guests` — guest identity and contact information

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `guest_id` | `BIGINT` | PK, AUTO_INCREMENT | Internal guest identifier. |
| `first_name` | `VARCHAR(100)` | | Guest first name. |
| `last_name` | `VARCHAR(100)` | | Guest last name. |
| `email` | `VARCHAR(255)` | DEFAULT empty; indexed | Guest email address. |
| `phone` | `VARCHAR(60)` | DEFAULT empty; indexed | Guest contact number. |
| `id_type` | `VARCHAR(60)` | DEFAULT empty | Type of identification document. |
| `id_number` | `VARCHAR(120)` | DEFAULT empty | Identification number. |

### A.7 `reservations` — guest room bookings and stay details

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `reservation_id` | `VARCHAR(100)` | PK | Reservation identifier. |
| `guest_id` | `BIGINT` | FK → `guests.guest_id` | Guest associated with the booking. |
| `room_id` | `INT` | FK → `rooms.room_id` | Room assigned to the stay. |
| `created_by` | `VARCHAR(30)` | FK → `staff_members.staff_id` | Staff member who created the booking. |
| `check_in` | `DATE` | Indexed with `check_out` | Scheduled arrival date. |
| `check_out` | `DATE` | Indexed with `check_in` | Scheduled departure date. |
| `adults` | `INT` | DEFAULT 1 | Number of adult guests. |
| `children` | `INT` | DEFAULT 0 | Number of child guests. |
| `agreed_amount` | `DECIMAL(12,2)` | DEFAULT 0 | Agreed booking price retained for this reservation. |
| `deposit` | `DECIMAL(12,2)` | DEFAULT 0 | Deposit amount recorded for the booking. |
| `deposit_paid_at` | `DATETIME` | NULL allowed | Time the deposit was recorded as paid. |
| `payment_method` | `VARCHAR(60)` | DEFAULT empty | Payment method recorded for the deposit/booking. |
| `payment_status` | `VARCHAR(30)` | DEFAULT `Pending` | Booking payment status. |
| `payment_reference` | `VARCHAR(120)` | DEFAULT empty | Reference associated with the booking payment. |
| `requests` | `TEXT` | NULL allowed | Guest requests or notes. |
| `status` | `VARCHAR(40)` | DEFAULT `Reserved`; indexed | Reservation lifecycle status. |
| `checked_in_at` | `DATETIME` | NULL allowed | Actual check-in timestamp. |
| `checked_out_at` | `DATETIME` | NULL allowed | Actual check-out timestamp. |

### A.8 `bills` — reservation invoice and balance

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `bill_id` | `VARCHAR(100)` | PK | Bill identifier. |
| `reservation_id` | `VARCHAR(100)` | UNIQUE, FK → `reservations.reservation_id` | Reservation billed; UNIQUE permits at most one bill per reservation. |
| `room_total` | `DECIMAL(12,2)` | DEFAULT 0 | Room charge total. |
| `service_total` | `DECIMAL(12,2)` | DEFAULT 0 | Additional service charge total. |
| `total_amount` | `DECIMAL(12,2)` | DEFAULT 0 | Total bill amount. |
| `amount_due` | `DECIMAL(12,2)` | DEFAULT 0 | Remaining unpaid balance. |
| `status` | `VARCHAR(30)` | DEFAULT `Due`; indexed | Bill payment status. |
| `due_date` | `DATE` | NULL allowed | Date payment is due. |
| `paid_at` | `DATETIME` | NULL allowed | Time the bill was fully paid. |
| `payment_method` | `VARCHAR(60)` | DEFAULT empty | Payment method recorded at bill level. |

### A.9 `payments` — payment transactions

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `payment_id` | `VARCHAR(100)` | PK | Payment transaction identifier. |
| `bill_id` | `VARCHAR(100)` | FK → `bills.bill_id` | Bill receiving the payment. |
| `recorded_by` | `VARCHAR(30)` | FK → `staff_members.staff_id` | Staff member who recorded the payment. |
| `amount` | `DECIMAL(12,2)` | | Amount of this payment. |
| `payment_method` | `VARCHAR(60)` | | Cash, card, or another recorded method. |
| `payment_status` | `VARCHAR(30)` | DEFAULT `Succeeded`; indexed | Transaction result/status. |
| `reference_number` | `VARCHAR(120)` | DEFAULT empty | Payment reference, if applicable. |
| `failure_reason` | `VARCHAR(255)` | DEFAULT empty | Failure detail when applicable. |
| `paid_at` | `DATETIME` | DEFAULT current timestamp | Date and time the transaction was recorded. |

### A.10 `service_charges` — additional services during a stay

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `charge_id` | `VARCHAR(100)` | PK | Service-charge line identifier. |
| `reservation_id` | `VARCHAR(100)` | FK → `reservations.reservation_id` | Reservation receiving the service. |
| `service_name` | `VARCHAR(100)` | | Name of the service. |
| `unit_price` | `DECIMAL(12,2)` | DEFAULT 0 | Price per service unit. |
| `quantity` | `INT` | DEFAULT 1 | Number of units. |
| `amount` | `DECIMAL(12,2)` | DEFAULT 0 | Line amount, normally unit price multiplied by quantity. |

### A.11 `housekeeping_tasks` — cleaning and maintenance assignments

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `task_id` | `VARCHAR(100)` | PK | Task identifier. |
| `room_id` | `INT` | FK → `rooms.room_id` | Room receiving the task. |
| `staff_id` | `VARCHAR(30)` | FK → `staff_members.staff_id` | Assigned staff member. |
| `task_type` | `VARCHAR(80)` | | Cleaning or maintenance task type. |
| `task_date` | `DATE` | Indexed with staff ID | Scheduled task date. |
| `status` | `VARCHAR(30)` | DEFAULT `Pending`; indexed | Task progress status. |
| `remarks` | `TEXT` | NULL allowed | Task notes. |
| `started_at` | `DATETIME` | NULL allowed | Task start time. |
| `completed_at` | `DATETIME` | NULL allowed | Task completion time. |

### A.12 `metadata` — shared data revision

| Field | MySQL type | Key / rule | Description |
|---|---|---|---|
| `id` | `INT` | PK | Metadata row identifier; the application initializes row `1`. |
| `revision` | `INT` | DEFAULT 0 | Revision counter used to detect stale data updates. |

## Appendix B: SQL query examples and expected result columns

Run these read-only queries after starting the application once so that the schema and sample room inventory are initialized. The result grids are intentionally not filled with invented values; capture actual rows from your own configured database for submission.

```sql
USE hotel_management;

-- Room inventory with room type and rate
SELECT r.room_number, rt.type_name, r.room_rate, r.status
FROM rooms AS r
JOIN room_types AS rt ON rt.room_type_id = r.room_type_id
ORDER BY r.room_number;

-- Reservations with guest and room details
SELECT rv.reservation_id, g.first_name, g.last_name, r.room_number,
       rv.check_in, rv.check_out, rv.status
FROM reservations AS rv
JOIN guests AS g ON g.guest_id = rv.guest_id
JOIN rooms AS r ON r.room_id = rv.room_id
ORDER BY rv.check_in;

-- Bills and payments
SELECT b.bill_id, b.reservation_id, b.total_amount, b.amount_due,
       p.payment_id, p.amount, p.payment_status
FROM bills AS b
LEFT JOIN payments AS p ON p.bill_id = b.bill_id
ORDER BY b.bill_id, p.paid_at;

-- Housekeeping workload
SELECT h.task_id, r.room_number, s.first_name, s.last_name,
       h.task_type, h.task_date, h.status
FROM housekeeping_tasks AS h
JOIN rooms AS r ON r.room_id = h.room_id
JOIN staff_members AS s ON s.staff_id = h.staff_id
ORDER BY h.task_date, r.room_number;
```

**Expected output:** the room query returns one row per room with its room type and status. The reservation query returns booking, guest, and room details. The bill query returns each bill and any matching payment rows; a bill with no payments still appears because the query uses a `LEFT JOIN`. The housekeeping query returns assigned task, room, and staff information. The exact row values depend on the records in the local database, so attach genuine Workbench screenshots of the query and returned rows instead of filling in sample results that were not observed.

## Appendix C: Submission evidence checklist

- Attach an ERD image from [`ERD.svg`](../ERD.svg) or export it from MySQL Workbench.
- Attach Workbench screenshots for the Appendix B queries and their actual results.
- Record actual database test outcomes after running each case; the Chapter 3 matrix is a template and pending items are not pass results.

- Include [`server/schema.sql`](../server/schema.sql) as the SQL schema export and the source repository as applicable.
- Ensure each group member can explain the database design, keys, relationships, normalization, and SQL queries.
