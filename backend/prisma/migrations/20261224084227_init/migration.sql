-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `role` ENUM('candidate', 'admin') NOT NULL DEFAULT 'candidate',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resumes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `file_name` VARCHAR(191) NOT NULL,
    `file_type` VARCHAR(191) NOT NULL,
    `file_path` VARCHAR(191) NULL,
    `raw_text` LONGTEXT NOT NULL,
    `resume_score` DOUBLE NULL,
    `score_details` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `resumes_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `resume_profiles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `resume_id` INTEGER NOT NULL,
    `education` JSON NULL,
    `skills` JSON NULL,
    `technical_skills` JSON NULL,
    `soft_skills` JSON NULL,
    `projects` JSON NULL,
    `internships` JSON NULL,
    `certifications` JSON NULL,
    `experience` JSON NULL,
    `achievements` JSON NULL,
    `eligibility_info` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `resume_profiles_resume_id_key`(`resume_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_listings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(191) NOT NULL,
    `company` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `jd_text` LONGTEXT NOT NULL,
    `required_skills` JSON NOT NULL,
    `preferred_technologies` JSON NULL,
    `education_req` VARCHAR(191) NULL,
    `experience_min` INTEGER NOT NULL DEFAULT 0,
    `experience_max` INTEGER NULL,
    `is_predefined` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `job_listings_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `government_jobs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(191) NOT NULL,
    `organization` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `qualification` TEXT NOT NULL,
    `required_skills` JSON NOT NULL,
    `recruitment_process` TEXT NOT NULL,
    `official_notification_url` VARCHAR(191) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `government_jobs_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eligibility_rules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `government_job_id` INTEGER NOT NULL,
    `min_age` INTEGER NULL,
    `max_age` INTEGER NULL,
    `min_percentage` DOUBLE NULL,
    `degree_required` BOOLEAN NOT NULL DEFAULT true,
    `allowed_branches` JSON NULL,
    `min_experience_years` DOUBLE NULL DEFAULT 0,
    `extra_requirements` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `eligibility_rules_government_job_id_key`(`government_job_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `jd_analyses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `resume_id` INTEGER NOT NULL,
    `job_listing_id` INTEGER NULL,
    `custom_title` VARCHAR(191) NULL,
    `jd_text` LONGTEXT NOT NULL,
    `skill_score` DOUBLE NOT NULL,
    `technology_score` DOUBLE NOT NULL,
    `experience_score` DOUBLE NOT NULL,
    `education_score` DOUBLE NOT NULL,
    `semantic_similarity` DOUBLE NOT NULL,
    `final_match_percent` DOUBLE NOT NULL,
    `matching_skills` JSON NOT NULL,
    `missing_skills` JSON NOT NULL,
    `keyword_gaps` JSON NULL,
    `relevant_experience` JSON NULL,
    `relevant_projects` JSON NULL,
    `improvements` JSON NULL,
    `ai_used` BOOLEAN NOT NULL DEFAULT false,
    `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    `ai_explanation` LONGTEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `jd_analyses_user_id_idx`(`user_id`),
    INDEX `jd_analyses_resume_id_idx`(`resume_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `match_results` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `resume_id` INTEGER NOT NULL,
    `match_type` VARCHAR(191) NOT NULL,
    `job_listing_id` INTEGER NULL,
    `government_job_id` INTEGER NULL,
    `match_percent` DOUBLE NOT NULL,
    `eligibility_status` ENUM('ELIGIBLE', 'NOT_ELIGIBLE', 'CANNOT_DETERMINE') NULL,
    `eligibility_reason` JSON NULL,
    `matching_skills` JSON NOT NULL,
    `missing_skills` JSON NOT NULL,
    `ai_explanation` TEXT NULL,
    `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `match_results_user_id_match_type_idx`(`user_id`, `match_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `interview_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `target_role` VARCHAR(191) NULL,
    `current_module` ENUM('HR', 'TECHNICAL', 'PROJECT', 'CODING', 'COMMUNICATION') NOT NULL DEFAULT 'HR',
    `current_question` INTEGER NOT NULL DEFAULT 1,
    `question_number` INTEGER NOT NULL DEFAULT 1,
    `difficulty` VARCHAR(191) NOT NULL DEFAULT 'medium',
    `answer_score` DOUBLE NULL,
    `completed_modules` JSON NOT NULL,
    `interview_status` ENUM('IN_PROGRESS', 'COMPLETED') NOT NULL DEFAULT 'IN_PROGRESS',
    `readiness_score` DOUBLE NULL,
    `overall_feedback` LONGTEXT NULL,
    `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    INDEX `interview_sessions_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `interview_questions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `module` ENUM('HR', 'TECHNICAL', 'PROJECT', 'CODING', 'COMMUNICATION') NOT NULL,
    `question_number` INTEGER NOT NULL,
    `difficulty` VARCHAR(191) NOT NULL DEFAULT 'medium',
    `question_text` LONGTEXT NOT NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `interview_questions_session_id_module_idx`(`session_id`, `module`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `interview_answers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `question_id` INTEGER NOT NULL,
    `module` ENUM('HR', 'TECHNICAL', 'PROJECT', 'CODING', 'COMMUNICATION') NOT NULL,
    `answer_text` LONGTEXT NOT NULL,
    `language` VARCHAR(191) NULL,
    `score` DOUBLE NOT NULL DEFAULT 0,
    `evaluation` JSON NULL,
    `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    `submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `interview_answers_session_id_module_idx`(`session_id`, `module`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `interview_scores` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `module` ENUM('HR', 'TECHNICAL', 'PROJECT', 'CODING', 'COMMUNICATION') NOT NULL,
    `score` DOUBLE NOT NULL,
    `feedback` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `interview_scores_session_id_module_key`(`session_id`, `module`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recommendations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `priority` VARCHAR(191) NOT NULL DEFAULT 'medium',
    `skills` JSON NULL,
    `resources` JSON NULL,
    `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `recommendations_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roadmaps` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `target_role` VARCHAR(191) NULL,
    `phases` JSON NOT NULL,
    `summary` LONGTEXT NULL,
    `is_fallback` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `roadmaps_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `resumes` ADD CONSTRAINT `resumes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resume_profiles` ADD CONSTRAINT `resume_profiles_resume_id_fkey` FOREIGN KEY (`resume_id`) REFERENCES `resumes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eligibility_rules` ADD CONSTRAINT `eligibility_rules_government_job_id_fkey` FOREIGN KEY (`government_job_id`) REFERENCES `government_jobs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jd_analyses` ADD CONSTRAINT `jd_analyses_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jd_analyses` ADD CONSTRAINT `jd_analyses_resume_id_fkey` FOREIGN KEY (`resume_id`) REFERENCES `resumes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jd_analyses` ADD CONSTRAINT `jd_analyses_job_listing_id_fkey` FOREIGN KEY (`job_listing_id`) REFERENCES `job_listings`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `match_results` ADD CONSTRAINT `match_results_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `match_results` ADD CONSTRAINT `match_results_resume_id_fkey` FOREIGN KEY (`resume_id`) REFERENCES `resumes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `match_results` ADD CONSTRAINT `match_results_job_listing_id_fkey` FOREIGN KEY (`job_listing_id`) REFERENCES `job_listings`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `match_results` ADD CONSTRAINT `match_results_government_job_id_fkey` FOREIGN KEY (`government_job_id`) REFERENCES `government_jobs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `interview_sessions` ADD CONSTRAINT `interview_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `interview_questions` ADD CONSTRAINT `interview_questions_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `interview_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `interview_answers` ADD CONSTRAINT `interview_answers_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `interview_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `interview_answers` ADD CONSTRAINT `interview_answers_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `interview_questions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `interview_scores` ADD CONSTRAINT `interview_scores_session_id_fkey` FOREIGN KEY (`session_id`) REFERENCES `interview_sessions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recommendations` ADD CONSTRAINT `recommendations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `roadmaps` ADD CONSTRAINT `roadmaps_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
