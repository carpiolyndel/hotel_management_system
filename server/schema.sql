USE hotel_management_app;

CREATE TABLE IF NOT EXISTS metadata (
  id INT PRIMARY KEY,
  revision INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS accounts (
  account_id VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
  username VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(30) NOT NULL,
  salt CHAR(32) NOT NULL,
  password_hash CHAR(128) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  CHECK (role IN ('Admin', 'Frontdesk', 'Housekeeping'))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS staff_members (
  staff_id VARCHAR(30) PRIMARY KEY,
  account_id VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  department VARCHAR(40) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Active',
  FOREIGN KEY (account_id) REFERENCES accounts(account_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  token CHAR(64) PRIMARY KEY,
  account_id VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  expires BIGINT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(account_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  INDEX idx_sessions_expires (expires)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  audit_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  account_id VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
  action VARCHAR(100) NOT NULL,
  resource VARCHAR(100) NOT NULL DEFAULT '',
  details VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (account_id) REFERENCES accounts(account_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_audit_created_at (created_at),
  INDEX idx_audit_account (account_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS room_types (
  room_type_id INT PRIMARY KEY,
  type_name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL DEFAULT '',
  base_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  capacity INT NOT NULL DEFAULT 2
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS rooms (
  room_id INT AUTO_INCREMENT PRIMARY KEY,
  room_number VARCHAR(20) NOT NULL UNIQUE,
  room_type_id INT NOT NULL,
  room_rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'Available',
  FOREIGN KEY (room_type_id) REFERENCES room_types(room_type_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_rooms_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS guests (
  guest_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL DEFAULT '',
  phone VARCHAR(60) NOT NULL DEFAULT '',
  id_type VARCHAR(60) NOT NULL DEFAULT '',
  id_number VARCHAR(120) NOT NULL DEFAULT '',
  INDEX idx_guests_email (email),
  INDEX idx_guests_phone (phone)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reservations (
  reservation_id VARCHAR(100) PRIMARY KEY,
  guest_id BIGINT NOT NULL,
  room_id INT NOT NULL,
  created_by VARCHAR(30) NOT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  adults INT NOT NULL DEFAULT 1,
  children INT NOT NULL DEFAULT 0,
  agreed_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  deposit DECIMAL(12,2) NOT NULL DEFAULT 0,
  deposit_paid_at DATETIME NULL,
  payment_method VARCHAR(60) NOT NULL DEFAULT '',
  payment_status VARCHAR(30) NOT NULL DEFAULT 'Pending',
  payment_reference VARCHAR(120) NOT NULL DEFAULT '',
  requests TEXT,
  status VARCHAR(40) NOT NULL DEFAULT 'Reserved',
  checked_in_at DATETIME NULL,
  checked_out_at DATETIME NULL,
  FOREIGN KEY (guest_id) REFERENCES guests(guest_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (room_id) REFERENCES rooms(room_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (created_by) REFERENCES staff_members(staff_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_reservations_dates (check_in, check_out),
  INDEX idx_reservations_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bills (
  bill_id VARCHAR(100) PRIMARY KEY,
  reservation_id VARCHAR(100) NOT NULL UNIQUE,
  room_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  service_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  amount_due DECIMAL(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'Due',
  due_date DATE NULL,
  paid_at DATETIME NULL,
  payment_method VARCHAR(60) NOT NULL DEFAULT '',
  FOREIGN KEY (reservation_id) REFERENCES reservations(reservation_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_bills_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  payment_id VARCHAR(100) PRIMARY KEY,
  bill_id VARCHAR(100) NOT NULL,
  recorded_by VARCHAR(30) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(60) NOT NULL,
  payment_status VARCHAR(30) NOT NULL DEFAULT 'Succeeded',
  reference_number VARCHAR(120) NOT NULL DEFAULT '',
  failure_reason VARCHAR(255) NOT NULL DEFAULT '',
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (bill_id) REFERENCES bills(bill_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (recorded_by) REFERENCES staff_members(staff_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_payments_status (payment_status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS service_charges (
  charge_id VARCHAR(100) PRIMARY KEY,
  reservation_id VARCHAR(100) NOT NULL,
  service_name VARCHAR(100) NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  quantity INT NOT NULL DEFAULT 1,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (reservation_id) REFERENCES reservations(reservation_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS housekeeping_tasks (
  task_id VARCHAR(100) PRIMARY KEY,
  room_id INT NOT NULL,
  staff_id VARCHAR(30) NOT NULL,
  task_type VARCHAR(80) NOT NULL,
  task_date DATE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Pending',
  remarks TEXT,
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(room_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (staff_id) REFERENCES staff_members(staff_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  INDEX idx_tasks_staff_date (staff_id, task_date),
  INDEX idx_tasks_status (status)
) ENGINE=InnoDB;

INSERT IGNORE INTO metadata (id, revision) VALUES (1, 0);
