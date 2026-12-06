-- =====================================================================
-- agroWish - Migration v2: Email/Phone Auth & Personal Profile Fields
-- Target Engine: MySQL 8.0+ (utf8mb4_unicode_ci)
-- Idempotent Migration: Safe to execute multiple times without data loss
-- =====================================================================

USE `agrowish_db`;

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- 1. Make users.email NULLable (UNIQUE allows multiple NULLs in MySQL)
-- ---------------------------------------------------------------------
UPDATE `users` SET `email` = NULL WHERE TRIM(COALESCE(`email`, '')) = '';

ALTER TABLE `users`
  MODIFY COLUMN `email` VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL COMMENT 'Unique contact/login email (nullable if registered via phone)';

-- Ensure UNIQUE index on users.email exists
SET @idx_email_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'email'
    AND NON_UNIQUE = 0
);
SET @sql := IF(@idx_email_exists = 0,
  'ALTER TABLE `users` ADD UNIQUE KEY `uq_users_email` (`email`)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------
-- 2. Make users.phone VARCHAR(15) UNIQUE NULL
-- ---------------------------------------------------------------------
UPDATE `users` SET `phone` = NULL WHERE TRIM(COALESCE(`phone`, '')) = '';
UPDATE `users` SET `phone` = LEFT(REPLACE(TRIM(`phone`), ' ', ''), 15) WHERE `phone` IS NOT NULL;

ALTER TABLE `users`
  MODIFY COLUMN `phone` VARCHAR(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL COMMENT 'Unique Bangladeshi 11-digit mobile number (01XXXXXXXXX)';

-- Ensure UNIQUE index on users.phone exists
SET @idx_phone_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'phone'
    AND NON_UNIQUE = 0
);
SET @sql := IF(@idx_phone_exists = 0,
  'ALTER TABLE `users` ADD UNIQUE KEY `uq_users_phone` (`phone`)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------
-- 3. Add CHECK constraint ensuring at least one of email or phone exists
-- ---------------------------------------------------------------------
SET @chk_exists := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND CONSTRAINT_NAME = 'chk_users_email_or_phone'
);
SET @sql := IF(@chk_exists = 0,
  'ALTER TABLE `users` ADD CONSTRAINT `chk_users_email_or_phone` CHECK (`email` IS NOT NULL OR `phone` IS NOT NULL)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------
-- 4. Track original registration identifier (locked on profile updates)
-- ---------------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'registered_with'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `registered_with` ENUM(''email'', ''phone'', ''both'') NOT NULL DEFAULT ''email'' COMMENT ''Original registration identifier that cannot be changed'' AFTER `phone`',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Backfill existing rows cleanly if phone-only
UPDATE `users`
SET `registered_with` = 'phone'
WHERE `email` IS NULL AND `phone` IS NOT NULL AND `registered_with` <> 'phone';

-- ---------------------------------------------------------------------
-- 5. Add optional personal profile columns: blood_group, nationality
-- ---------------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'blood_group'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `blood_group` ENUM(''A+'', ''A-'', ''B+'', ''B-'', ''AB+'', ''AB-'', ''O+'', ''O-'') NULL DEFAULT NULL COMMENT ''Optional user blood group'' AFTER `role`',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'nationality'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `nationality` VARCHAR(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL COMMENT ''Optional user nationality (e.g. বাংলাদেশী)'' AFTER `blood_group`',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
