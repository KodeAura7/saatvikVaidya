-- AlterTable
ALTER TABLE `CourseTeaser` ADD COLUMN `pageImageSrc` VARCHAR(300) NULL,
    ADD COLUMN `sameImage` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `showPageImage` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `CourseSection` ADD COLUMN `inSidebar` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `layout` JSON NULL;
