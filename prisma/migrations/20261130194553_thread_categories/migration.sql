/*
  Warnings:

  - Drops `Thread.kind` (question / case discussion / expert talk); threads
    are filed under admin-managed categories instead.

*/
-- DropIndex
DROP INDEX `Thread_kind_createdAt_idx` ON `Thread`;

-- AlterTable
ALTER TABLE `Thread` DROP COLUMN `kind`,
    ADD COLUMN `categoryId` INTEGER NULL;

-- CreateTable
CREATE TABLE `ThreadCategory` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(64) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `name` VARCHAR(80) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ThreadCategory_key_key`(`key`),
    INDEX `ThreadCategory_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Thread_categoryId_createdAt_idx` ON `Thread`(`categoryId`, `createdAt`);

-- AddForeignKey
ALTER TABLE `Thread` ADD CONSTRAINT `Thread_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `ThreadCategory`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Starting categories (the "Type" choices are replaced). Databases that were
-- seeded before this migration don't reseed, so they get these here; the seed
-- has the same keys and skips them. Admins edit them at
-- /admin/content/thread-categories. Earlier threads keep no category.
INSERT INTO `ThreadCategory` (`key`, `sortOrder`, `active`, `name`, `updatedAt`) VALUES
    ('kidney-care', 10, true, 'Kidney care', CURRENT_TIMESTAMP(3)),
    ('womens-health', 20, true, 'Women''s health', CURRENT_TIMESTAMP(3)),
    ('lifestyle-diseases', 30, true, 'Lifestyle diseases', CURRENT_TIMESTAMP(3)),
    ('digestive-health', 40, true, 'Digestive health', CURRENT_TIMESTAMP(3)),
    ('skin-hair', 50, true, 'Skin & hair', CURRENT_TIMESTAMP(3)),
    ('joint-bone', 60, true, 'Joint & bone care', CURRENT_TIMESTAMP(3)),
    ('mental-wellness', 70, true, 'Mental wellness', CURRENT_TIMESTAMP(3)),
    ('general', 80, true, 'General discussion', CURRENT_TIMESTAMP(3));
