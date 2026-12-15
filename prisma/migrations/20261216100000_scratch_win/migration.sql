-- AlterTable
ALTER TABLE `CoinLedger` MODIFY `reason` ENUM('earn_order', 'earn_reversal', 'earn_quiz', 'earn_scratch', 'earn_profile', 'redeem', 'redeem_return', 'admin_adjust') NOT NULL;

-- CreateTable
CREATE TABLE `ScratchPlay` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` VARCHAR(64) NOT NULL,
    `day` VARCHAR(10) NOT NULL,
    `questionId` INTEGER NOT NULL,
    `wrongOptionIds` JSON NOT NULL,
    `solved` BOOLEAN NOT NULL DEFAULT false,
    `coinsAwarded` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ScratchPlay_questionId_idx`(`questionId`),
    UNIQUE INDEX `ScratchPlay_userId_day_key`(`userId`, `day`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ScratchPlay` ADD CONSTRAINT `ScratchPlay_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScratchPlay` ADD CONSTRAINT `ScratchPlay_questionId_fkey` FOREIGN KEY (`questionId`) REFERENCES `QuizQuestion`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
