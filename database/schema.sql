-- Attendance Application Database Schema (MySQL 8.0+)
-- Charset: utf8mb4, Engine: InnoDB

CREATE DATABASE IF NOT EXISTS `attendance_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `attendance_db`;

-- 1. admins
CREATE TABLE IF NOT EXISTS `admins` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('super_admin', 'admin') NOT NULL DEFAULT 'admin',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `profile_image` VARCHAR(500) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admins_email` (`email`),
  KEY `idx_admins_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. departments
CREATE TABLE IF NOT EXISTS `departments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `department_name` VARCHAR(120) NOT NULL,
  `description` TEXT NULL,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_name` (`department_name`),
  KEY `idx_departments_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. employees
CREATE TABLE IF NOT EXISTS `employees` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `emp_id` VARCHAR(50) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(30) NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `department_id` INT UNSIGNED NULL,
  `designation` VARCHAR(120) NULL,
  `joining_date` DATE NOT NULL,
  `profile_image` VARCHAR(500) NULL,
  `employment_status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employees_emp_id` (`emp_id`),
  UNIQUE KEY `uq_employees_email` (`email`),
  KEY `idx_employees_department` (`department_id`),
  KEY `idx_employees_status` (`employment_status`),
  CONSTRAINT `fk_employees_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. attendance
CREATE TABLE IF NOT EXISTS `attendance` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `emp_id` VARCHAR(50) NOT NULL,
  `attendance_date` DATE NOT NULL,
  `check_in_time` DATETIME(3) NULL,
  `check_out_time` DATETIME(3) NULL,
  `total_working_minutes` INT UNSIGNED NOT NULL DEFAULT 0,
  `attendance_status` ENUM('present', 'late', 'half_day', 'absent', 'on_leave', 'holiday') NOT NULL DEFAULT 'present',
  `check_in_face_score` DECIMAL(6,2) NULL,
  `check_out_face_score` DECIMAL(6,2) NULL,
  `check_in_face_distance` DECIMAL(8,4) NULL,
  `check_out_face_distance` DECIMAL(8,4) NULL,
  `check_in_latitude` DECIMAL(10,7) NULL,
  `check_in_longitude` DECIMAL(10,7) NULL,
  `check_out_latitude` DECIMAL(10,7) NULL,
  `check_out_longitude` DECIMAL(10,7) NULL,
  `check_in_location_distance` DECIMAL(10,2) NULL,
  `check_out_location_distance` DECIMAL(10,2) NULL,
  `attendance_source` ENUM('biometric', 'manual_correction', 'leave_sync') NOT NULL DEFAULT 'biometric',
  `remarks` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_attendance_emp_date` (`emp_id`, `attendance_date`),
  KEY `idx_attendance_date` (`attendance_date`),
  KEY `idx_attendance_status` (`attendance_status`),
  CONSTRAINT `fk_attendance_employee` FOREIGN KEY (`emp_id`) REFERENCES `employees` (`emp_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. attendance_attempts
CREATE TABLE IF NOT EXISTS `attendance_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `emp_id` VARCHAR(50) NOT NULL,
  `action_type` ENUM('check_in', 'check_out') NOT NULL,
  `face_match` TINYINT(1) NOT NULL DEFAULT 0,
  `face_score` DECIMAL(6,2) NULL,
  `face_distance` DECIMAL(8,4) NULL,
  `location_verified` TINYINT(1) NULL,
  `attempt_status` ENUM('success', 'failed') NOT NULL,
  `failure_reason` VARCHAR(500) NULL,
  `attempted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_attempts_emp_date` (`emp_id`, `attempted_at`),
  KEY `idx_attempts_status` (`attempt_status`),
  CONSTRAINT `fk_attempts_employee` FOREIGN KEY (`emp_id`) REFERENCES `employees` (`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. office_locations
CREATE TABLE IF NOT EXISTS `office_locations` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `office_name` VARCHAR(150) NOT NULL,
  `address` VARCHAR(500) NOT NULL,
  `latitude` DECIMAL(10,7) NOT NULL,
  `longitude` DECIMAL(10,7) NOT NULL,
  `allowed_radius_meters` INT UNSIGNED NOT NULL DEFAULT 50,
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_office_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. employee_office_assignments
CREATE TABLE IF NOT EXISTS `employee_office_assignments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `emp_id` VARCHAR(50) NOT NULL,
  `office_id` INT UNSIGNED NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_emp_office` (`emp_id`),
  KEY `idx_assignment_office` (`office_id`),
  CONSTRAINT `fk_assignment_emp` FOREIGN KEY (`emp_id`) REFERENCES `employees` (`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_assignment_office` FOREIGN KEY (`office_id`) REFERENCES `office_locations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. attendance_settings
CREATE TABLE IF NOT EXISTS `attendance_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `organization_name` VARCHAR(150) NOT NULL DEFAULT 'Attendance',
  `organization_logo` VARCHAR(500) NULL,
  `contact_email` VARCHAR(191) NULL,
  `contact_phone` VARCHAR(50) NULL,
  `privacy_policy_text` TEXT NULL,
  `office_start_time` TIME NOT NULL DEFAULT '09:30:00',
  `office_end_time` TIME NOT NULL DEFAULT '18:30:00',
  `late_entry_grace_minutes` INT UNSIGNED NOT NULL DEFAULT 15,
  `minimum_working_minutes` INT UNSIGNED NOT NULL DEFAULT 480,
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  `date_format` VARCHAR(32) NOT NULL DEFAULT 'DD/MM/YYYY',
  `time_format` VARCHAR(16) NOT NULL DEFAULT '12h',
  `gps_verification_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `default_office_radius_meters` INT UNSIGNED NOT NULL DEFAULT 50,
  `max_gps_accuracy_meters` INT UNSIGNED NOT NULL DEFAULT 150,
  `working_days` JSON NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. holidays
CREATE TABLE IF NOT EXISTS `holidays` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `holiday_name` VARCHAR(150) NOT NULL,
  `holiday_date` DATE NOT NULL,
  `description` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_holidays_date` (`holiday_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. leave_requests
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `emp_id` VARCHAR(50) NOT NULL,
  `leave_type` ENUM('casual', 'sick', 'personal', 'other') NOT NULL,
  `from_date` DATE NOT NULL,
  `to_date` DATE NOT NULL,
  `reason` TEXT NOT NULL,
  `status` ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  `admin_remarks` TEXT NULL,
  `reviewed_by` INT UNSIGNED NULL,
  `reviewed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_leave_emp_status` (`emp_id`, `status`),
  KEY `idx_leave_dates` (`from_date`, `to_date`),
  CONSTRAINT `fk_leave_employee` FOREIGN KEY (`emp_id`) REFERENCES `employees` (`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `admins` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. audit_logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_id` VARCHAR(64) NOT NULL,
  `actor_role` ENUM('admin', 'employee', 'system') NOT NULL,
  `action` VARCHAR(120) NOT NULL,
  `target_id` VARCHAR(120) NULL,
  `description` TEXT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_audit_actor` (`actor_role`, `actor_id`),
  KEY `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. notifications
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recipient_id` VARCHAR(64) NOT NULL,
  `recipient_role` ENUM('admin', 'employee') NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `message` TEXT NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_notif_recipient` (`recipient_role`, `recipient_id`, `is_read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. password_reset_tokens
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` VARCHAR(64) NOT NULL,
  `user_role` ENUM('admin', 'employee') NOT NULL,
  `token_hash` VARCHAR(255) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `used_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_reset_user` (`user_role`, `user_id`),
  KEY `idx_reset_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. face_embeddings (local SFace 128-d binary embeddings)
CREATE TABLE IF NOT EXISTS `face_embeddings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `emp_id` VARCHAR(50) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `angle_index` TINYINT UNSIGNED NOT NULL,
  `embedding` BLOB NOT NULL,
  `embedding_dimension` SMALLINT UNSIGNED NOT NULL DEFAULT 128,
  `model_version` VARCHAR(100) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_employee_angle` (`emp_id`, `angle_index`),
  KEY `idx_face_employee` (`emp_id`),
  CONSTRAINT `fk_face_embeddings_employee`
    FOREIGN KEY (`emp_id`) REFERENCES `employees` (`emp_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
