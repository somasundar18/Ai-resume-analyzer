-- AlterTable
ALTER TABLE `government_jobs` ADD COLUMN `is_admin_modified` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `is_deleted` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `job_listings` ADD COLUMN `is_admin_modified` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `is_deleted` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `recommendations` ADD COLUMN `resume_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `roadmaps` ADD COLUMN `resume_id` INTEGER NULL;
