-- AlterTable
ALTER TABLE `CourseTeaser` ADD COLUMN `badge` VARCHAR(40) NULL,
    ADD COLUMN `contactNumber` VARCHAR(20) NULL,
    ADD COLUMN `imageSrc` VARCHAR(300) NULL,
    ADD COLUMN `offerState` ENUM('OPEN', 'CLOSED', 'ARCHIVE', 'COMING_SOON') NOT NULL DEFAULT 'OPEN';

-- CreateTable
CREATE TABLE `CourseSection` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `courseId` INTEGER NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `kind` VARCHAR(24) NOT NULL,
    `customName` VARCHAR(80) NULL,
    `bodyHtml` TEXT NULL,
    `media` JSON NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `items` JSON NULL,
    `buttons` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CourseSection_courseId_sortOrder_idx`(`courseId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CourseFile` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `courseId` INTEGER NULL,
    `fileKey` VARCHAR(191) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `contentType` VARCHAR(60) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `uploadedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CourseFile_fileKey_key`(`fileKey`),
    INDEX `CourseFile_courseId_idx`(`courseId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `CourseSection` ADD CONSTRAINT `CourseSection_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `CourseTeaser`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CourseFile` ADD CONSTRAINT `CourseFile_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `CourseTeaser`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

