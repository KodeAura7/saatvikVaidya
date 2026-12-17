-- AlterTable
ALTER TABLE `ThreadReport` ADD COLUMN `resolvedAt` DATETIME(3) NULL,
    ADD COLUMN `resolvedById` VARCHAR(64) NULL,
    ADD COLUMN `status` ENUM('open', 'actioned', 'dismissed') NOT NULL DEFAULT 'open';

-- CreateTable
CREATE TABLE `ThreadReplyReport` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `replyId` INTEGER NOT NULL,
    `reporterId` VARCHAR(64) NOT NULL,
    `reason` VARCHAR(64) NOT NULL,
    `status` ENUM('open', 'actioned', 'dismissed') NOT NULL DEFAULT 'open',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `resolvedAt` DATETIME(3) NULL,
    `resolvedById` VARCHAR(64) NULL,

    INDEX `ThreadReplyReport_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `ThreadReplyReport_replyId_status_idx`(`replyId`, `status`),
    UNIQUE INDEX `ThreadReplyReport_replyId_reporterId_key`(`replyId`, `reporterId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Thread_hidden_pinnedAt_createdAt_idx` ON `Thread`(`hidden`, `pinnedAt`, `createdAt`);

-- CreateIndex
CREATE INDEX `Thread_authorId_createdAt_idx` ON `Thread`(`authorId`, `createdAt`);

-- CreateIndex
CREATE FULLTEXT INDEX `Thread_title_body_idx` ON `Thread`(`title`, `body`);

-- CreateIndex
CREATE INDEX `ThreadReport_status_createdAt_idx` ON `ThreadReport`(`status`, `createdAt`);

-- CreateIndex
CREATE INDEX `ThreadReport_threadId_status_idx` ON `ThreadReport`(`threadId`, `status`);

-- AddForeignKey
ALTER TABLE `ThreadReport` ADD CONSTRAINT `ThreadReport_resolvedById_fkey` FOREIGN KEY (`resolvedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThreadReplyReport` ADD CONSTRAINT `ThreadReplyReport_replyId_fkey` FOREIGN KEY (`replyId`) REFERENCES `ThreadReply`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThreadReplyReport` ADD CONSTRAINT `ThreadReplyReport_reporterId_fkey` FOREIGN KEY (`reporterId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThreadReplyReport` ADD CONSTRAINT `ThreadReplyReport_resolvedById_fkey` FOREIGN KEY (`resolvedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
