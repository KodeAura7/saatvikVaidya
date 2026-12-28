-- Dr. Talk moderation: review states with a decision log and one appeal, an
-- author's "close comments" switch, and optional context on reports.
ALTER TABLE `Thread`
  ADD COLUMN `status` ENUM('published', 'under_review', 'changes_needed', 'not_published', 'withdrawn') NOT NULL DEFAULT 'published',
  ADD COLUMN `statusReason` VARCHAR(500) NULL,
  ADD COLUMN `commentsClosed` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `appealText` VARCHAR(1000) NULL,
  ADD COLUMN `appealStatus` ENUM('pending', 'decided') NULL;

CREATE INDEX `Thread_status_createdAt_idx` ON `Thread`(`status`, `createdAt`);

ALTER TABLE `ThreadReport` ADD COLUMN `context` VARCHAR(500) NULL;
ALTER TABLE `ThreadReplyReport` ADD COLUMN `context` VARCHAR(500) NULL;

CREATE TABLE `ThreadReview` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `threadId` INTEGER NOT NULL,
  `reviewerId` VARCHAR(64) NULL,
  `decision` ENUM('published', 'under_review', 'changes_needed', 'not_published', 'withdrawn') NOT NULL,
  `reason` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `ThreadReview_threadId_createdAt_idx`(`threadId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ThreadReview` ADD CONSTRAINT `ThreadReview_threadId_fkey` FOREIGN KEY (`threadId`) REFERENCES `Thread`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ThreadReview` ADD CONSTRAINT `ThreadReview_reviewerId_fkey` FOREIGN KEY (`reviewerId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
