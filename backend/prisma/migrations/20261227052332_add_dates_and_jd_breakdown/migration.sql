-- AlterTable
ALTER TABLE `government_jobs` ADD COLUMN `closing_date` DATETIME(3) NULL,
    ADD COLUMN `last_verified` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `jd_analyses` ADD COLUMN `breakdown` JSON NULL;

-- AlterTable
ALTER TABLE `job_listings` ADD COLUMN `closing_date` DATETIME(3) NULL,
    ADD COLUMN `last_verified` DATETIME(3) NULL;
