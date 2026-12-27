-- AlterTable
ALTER TABLE `interview_sessions` MODIFY `interview_status` ENUM('IN_PROGRESS', 'COMPLETED', 'ABANDONED') NOT NULL DEFAULT 'IN_PROGRESS';
