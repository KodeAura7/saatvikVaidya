-- AlterTable
ALTER TABLE `Quiz` ADD COLUMN `furtherReading` TEXT NULL;

-- AlterTable: Scratch & Win and Spin & Win are each played once a day
ALTER TABLE `ScratchPlay` ADD COLUMN `kind` VARCHAR(8) NOT NULL DEFAULT 'scratch';

-- The user's foreign key uses the old unique index, so add the new one first.
CREATE UNIQUE INDEX `ScratchPlay_userId_day_kind_key` ON `ScratchPlay`(`userId`, `day`, `kind`);
DROP INDEX `ScratchPlay_userId_day_key` ON `ScratchPlay`;
