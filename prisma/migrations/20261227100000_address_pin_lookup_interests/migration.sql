-- Shared address form with PIN lookup: saved addresses and the Build Your
-- Brand "Marketed by" details gain locality, city and district. Existing rows
-- are unaffected (new columns are optional). Step 3 interests are kept one row
-- per member and interest.
ALTER TABLE `Address`
  ADD COLUMN `locality` VARCHAR(120) NULL,
  ADD COLUMN `district` VARCHAR(100) NULL;

ALTER TABLE `BrandProfile`
  ADD COLUMN `marketedByLocality` VARCHAR(120) NULL,
  ADD COLUMN `marketedByCity` VARCHAR(100) NULL,
  ADD COLUMN `marketedByDistrict` VARCHAR(100) NULL,
  ADD COLUMN `marketedByState` VARCHAR(4) NULL;

CREATE TABLE `UserInterest` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` VARCHAR(64) NOT NULL,
  `interest` VARCHAR(40) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `UserInterest_userId_interest_key`(`userId`, `interest`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `UserInterest`
  ADD CONSTRAINT `UserInterest_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
