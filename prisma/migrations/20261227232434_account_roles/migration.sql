-- AlterTable
ALTER TABLE `User` ADD COLUMN `activeRoleId` INTEGER NULL;

-- AlterTable
ALTER TABLE `VerificationComment` ADD COLUMN `accountRoleId` INTEGER NULL;

-- CreateTable
CREATE TABLE `AccountRole` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` VARCHAR(64) NOT NULL,
    `userTypeId` INTEGER NOT NULL,
    `isPrimary` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('none', 'incomplete', 'pending', 'info_required', 'approved', 'rejected') NOT NULL DEFAULT 'incomplete',
    `profileKind` VARCHAR(40) NOT NULL DEFAULT 'none',
    `qualification` VARCHAR(160) NULL,
    `registrationBody` VARCHAR(160) NULL,
    `registrationNumber` VARCHAR(80) NULL,
    `organisation` VARCHAR(191) NULL,
    `designation` VARCHAR(160) NULL,
    `field` VARCHAR(160) NULL,
    `contactName` VARCHAR(120) NULL,
    `details` JSON NULL,
    `draft` BOOLEAN NOT NULL DEFAULT true,
    `submittedAt` DATETIME(3) NULL,
    `reviewedById` VARCHAR(64) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `AccountRole_status_idx`(`status`),
    INDEX `AccountRole_reviewedById_idx`(`reviewedById`),
    INDEX `AccountRole_userTypeId_idx`(`userTypeId`),
    UNIQUE INDEX `AccountRole_userId_userTypeId_key`(`userId`, `userTypeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_activeRoleId_fkey` FOREIGN KEY (`activeRoleId`) REFERENCES `AccountRole`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VerificationComment` ADD CONSTRAINT `VerificationComment_accountRoleId_fkey` FOREIGN KEY (`accountRoleId`) REFERENCES `AccountRole`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AccountRole` ADD CONSTRAINT `AccountRole_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AccountRole` ADD CONSTRAINT `AccountRole_userTypeId_fkey` FOREIGN KEY (`userTypeId`) REFERENCES `UserType`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AccountRole` ADD CONSTRAINT `AccountRole_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- A9 backfill: one primary role row per existing account, from its current
-- category and status. Reviewer and time come from the latest approve or
-- decline decision. The User columns stay the source of truth for the
-- primary category; this row mirrors them.
INSERT INTO `AccountRole` (`userId`, `userTypeId`, `isPrimary`, `status`, `profileKind`, `draft`, `submittedAt`, `reviewedById`, `reviewedAt`, `createdAt`, `updatedAt`)
SELECT
  u.`id`,
  u.`userTypeId`,
  true,
  u.`verificationStatus`,
  t.`profileKind`,
  COALESCE(p.`draft`, true),
  COALESCE(p.`submittedAt`, u.`verificationSubmittedAt`),
  (SELECT c.`authorId` FROM `VerificationComment` c
     WHERE c.`userId` = u.`id` AND c.`decision` IN ('approved', 'rejected')
     ORDER BY c.`createdAt` DESC, c.`id` DESC LIMIT 1),
  (SELECT c.`createdAt` FROM `VerificationComment` c
     WHERE c.`userId` = u.`id` AND c.`decision` IN ('approved', 'rejected')
     ORDER BY c.`createdAt` DESC, c.`id` DESC LIMIT 1),
  u.`createdAt`,
  CURRENT_TIMESTAMP(3)
FROM `User` u
JOIN `UserType` t ON t.`id` = u.`userTypeId`
LEFT JOIN `ProfessionalProfile` p ON p.`userId` = u.`id`;
