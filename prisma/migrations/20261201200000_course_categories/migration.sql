-- AlterTable
ALTER TABLE `CourseTeaser` ADD COLUMN `category` VARCHAR(40) NULL,
    ADD COLUMN `certification` VARCHAR(300) NULL,
    ADD COLUMN `enrolledBase` INTEGER NOT NULL DEFAULT 0;
