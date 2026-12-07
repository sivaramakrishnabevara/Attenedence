USE `attendance_db`;

-- Default attendance settings (Mon-Fri working days by default; configurable in Admin Settings)
INSERT INTO `attendance_settings` (
  `id`,
  `organization_name`,
  `office_start_time`,
  `office_end_time`,
  `late_entry_grace_minutes`,
  `minimum_working_minutes`,
  `timezone`,
  `date_format`,
  `time_format`,
  `gps_verification_enabled`,
  `default_office_radius_meters`,
  `max_gps_accuracy_meters`,
  `working_days`,
  `privacy_policy_text`
)
SELECT
  1,
  'Attendance',
  '09:30:00',
  '18:30:00',
  15,
  480,
  'Asia/Kolkata',
  'DD/MM/YYYY',
  '12h',
  1,
  50,
  150,
  JSON_ARRAY('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'),
  'Biometric facial embeddings are processed solely for authorized attendance verification and are not stored as raw images in the application database.'
WHERE NOT EXISTS (SELECT 1 FROM `attendance_settings` WHERE `id` = 1);

-- Default departments
INSERT IGNORE INTO `departments` (`department_name`, `description`, `status`) VALUES
  ('Engineering', 'Software development and technical operations', 'active'),
  ('Human Resources', 'People operations and recruitment', 'active'),
  ('Operations', 'Business operations and administration', 'active');
