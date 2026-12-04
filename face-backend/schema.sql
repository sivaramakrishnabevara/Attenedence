USE `attendance_db`;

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
