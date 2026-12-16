-- Dr. Talk: members save talks to read later (the feed's "Saved" pill).
CREATE TABLE `ThreadSave` (
    `threadId` INTEGER NOT NULL,
    `userId` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ThreadSave_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`threadId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ThreadSave` ADD CONSTRAINT `ThreadSave_threadId_fkey` FOREIGN KEY (`threadId`) REFERENCES `Thread`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ThreadSave` ADD CONSTRAINT `ThreadSave_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
