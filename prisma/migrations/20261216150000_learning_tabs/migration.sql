-- /courses tabs: learners' course feedback and the "Ebooks & resources" links.
CREATE TABLE `CourseFeedback` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `courseId` INTEGER NOT NULL,
    `userId` VARCHAR(64) NOT NULL,
    `rating` INTEGER NOT NULL,
    `comment` VARCHAR(1000) NOT NULL,
    `hidden` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CourseFeedback_hidden_createdAt_idx`(`hidden`, `createdAt`),
    INDEX `CourseFeedback_userId_idx`(`userId`),
    UNIQUE INDEX `CourseFeedback_courseId_userId_key`(`courseId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `LearningResource` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(64) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `title` VARCHAR(160) NOT NULL,
    `description` VARCHAR(400) NULL,
    `url` VARCHAR(500) NOT NULL,
    `resourceType` VARCHAR(20) NOT NULL,
    `topic` VARCHAR(60) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LearningResource_key_key`(`key`),
    INDEX `LearningResource_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `CourseFeedback` ADD CONSTRAINT `CourseFeedback_courseId_fkey` FOREIGN KEY (`courseId`) REFERENCES `CourseTeaser`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `CourseFeedback` ADD CONSTRAINT `CourseFeedback_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
