-- Dr. Talk: restricted clinical cases, block / mute / not interested, reply media.
ALTER TABLE `Thread` ADD COLUMN `visibility` ENUM('public', 'restricted') NOT NULL DEFAULT 'public';
CREATE INDEX `Thread_visibility_status_createdAt_idx` ON `Thread`(`visibility`, `status`, `createdAt`);

CREATE TABLE `ThreadReplyMedia` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `replyId` INTEGER NOT NULL,
  `fileKey` VARCHAR(191) NOT NULL,
  `contentType` VARCHAR(32) NOT NULL,
  `position` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `ThreadReplyMedia_fileKey_key`(`fileKey`),
  INDEX `ThreadReplyMedia_replyId_position_idx`(`replyId`, `position`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `UserBlock` (
  `blockerId` VARCHAR(64) NOT NULL,
  `blockedId` VARCHAR(64) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `UserBlock_blockedId_idx`(`blockedId`),
  PRIMARY KEY (`blockerId`, `blockedId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `UserMute` (
  `muterId` VARCHAR(64) NOT NULL,
  `mutedId` VARCHAR(64) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `UserMute_mutedId_idx`(`mutedId`),
  PRIMARY KEY (`muterId`, `mutedId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ThreadNotInterested` (
  `threadId` INTEGER NOT NULL,
  `userId` VARCHAR(64) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `ThreadNotInterested_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`threadId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ThreadReplyMedia` ADD CONSTRAINT `ThreadReplyMedia_replyId_fkey` FOREIGN KEY (`replyId`) REFERENCES `ThreadReply`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `UserBlock`
  ADD CONSTRAINT `UserBlock_blockerId_fkey` FOREIGN KEY (`blockerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `UserBlock_blockedId_fkey` FOREIGN KEY (`blockedId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `UserMute`
  ADD CONSTRAINT `UserMute_muterId_fkey` FOREIGN KEY (`muterId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `UserMute_mutedId_fkey` FOREIGN KEY (`mutedId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ThreadNotInterested`
  ADD CONSTRAINT `ThreadNotInterested_threadId_fkey` FOREIGN KEY (`threadId`) REFERENCES `Thread`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `ThreadNotInterested_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
