-- AlterTable
ALTER TABLE `User` ADD COLUMN `firstName` VARCHAR(80) NULL,
    ADD COLUMN `lastName` VARCHAR(80) NULL,
    MODIFY `verificationStatus` ENUM('none', 'incomplete', 'pending', 'info_required', 'approved', 'rejected') NOT NULL DEFAULT 'none';

-- AlterTable
ALTER TABLE `UserType` ADD COLUMN `categoryGroup` VARCHAR(40) NOT NULL DEFAULT '',
    ADD COLUMN `discipline` VARCHAR(40) NULL,
    ADD COLUMN `profileKind` VARCHAR(40) NOT NULL DEFAULT 'none',
    ADD COLUMN `roleKey` VARCHAR(40) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `VerificationComment` ADD COLUMN `fields` JSON NULL,
    MODIFY `decision` ENUM('approved', 'rejected', 'info_required') NOT NULL;

-- CreateTable
CREATE TABLE `ProfessionalProfile` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` VARCHAR(64) NOT NULL,
    `profileKind` VARCHAR(40) NOT NULL,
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
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProfessionalProfile_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ProfessionalProfile` ADD CONSTRAINT `ProfessionalProfile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Registration spec (docs/SPEC_REGISTRATION_DR_TALK.md), tasks A1, A2, A4, A5.

-- The 24 account categories. The six keys that already exist (customer,
-- doctor, student, clinic, pharmacy, stockist) keep their rows and ids, so
-- every existing account stays where it is: Customer becomes Individual
-- Customer, Ayurveda Doctor and Student stay, Clinic / Hospital becomes
-- Clinic / Panchakarma Centre, Pharmacy / Store becomes Pharmacy / Medical
-- Store Owner and Stockist / Distributor stays. Nobody gains or loses a
-- privilege: the flags of those six rows are unchanged.
INSERT INTO `UserType`
  (`key`, `label`, `categoryGroup`, `discipline`, `roleKey`, `profileKind`, `isProfessional`, `requiresVerification`, `bulkPricing`, `sortOrder`, `active`, `createdAt`, `updatedAt`)
VALUES
  ('doctor', 'Ayurveda Doctor', 'ayurveda', 'ayurveda', 'doctor', 'doctor', true, true, false, 10, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('student', 'Ayurveda Student / Intern', 'ayurveda', 'ayurveda', 'student', 'student', true, true, false, 20, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('yoga_doctor', 'Yoga & Naturopathy Doctor / Teacher', 'yoga_naturopathy', 'yoga_naturopathy', 'yoga_teacher', 'yoga', true, true, false, 30, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('yoga_student', 'Yoga & Naturopathy Student / Intern', 'yoga_naturopathy', 'yoga_naturopathy', 'student', 'student', true, true, false, 40, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('unani_doctor', 'Unani Doctor', 'unani', 'unani', 'doctor', 'doctor', true, true, false, 50, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('unani_student', 'Unani Student / Intern', 'unani', 'unani', 'student', 'student', true, true, false, 60, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('homoeopathy_doctor', 'Homoeopathy Doctor', 'homoeopathy', 'homoeopathy', 'doctor', 'doctor', true, true, false, 70, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('homoeopathy_student', 'Homoeopathy Student / Intern', 'homoeopathy', 'homoeopathy', 'student', 'student', true, true, false, 80, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('siddha_doctor', 'Siddha Doctor', 'siddha', 'siddha', 'doctor', 'doctor', true, true, false, 90, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('siddha_student', 'Siddha Student / Intern', 'siddha', 'siddha', 'student', 'student', true, true, false, 100, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('sowa_rigpa_doctor', 'Sowa-Rigpa Doctor', 'sowa_rigpa', 'sowa_rigpa', 'doctor', 'doctor', true, true, false, 110, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('sowa_rigpa_student', 'Sowa-Rigpa Student / Intern', 'sowa_rigpa', 'sowa_rigpa', 'student', 'student', true, true, false, 120, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('allopathic_doctor', 'Allopathic Doctor', 'other_professionals', 'allopathy', 'doctor', 'doctor', true, true, false, 130, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('other_healthcare', 'Other Healthcare Professional', 'other_professionals', NULL, 'other_healthcare', 'other_healthcare', true, true, false, 140, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('therapist', 'Therapist / Nursing Professional', 'other_professionals', NULL, 'therapist', 'therapist', true, true, false, 150, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('medical_rep', 'Medical Representative', 'other_professionals', NULL, 'medical_rep', 'medical_rep', true, true, false, 160, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('clinic', 'Clinic / Panchakarma Centre', 'organisations', NULL, 'clinic', 'clinic_hospital', true, true, false, 170, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('hospital', 'Hospital / Healthcare Centre', 'organisations', NULL, 'hospital', 'clinic_hospital', true, true, false, 180, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('college', 'College / University / Institute', 'organisations', NULL, 'college', 'college', true, true, false, 190, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('pharmacy', 'Pharmacy / Medical Store Owner', 'trade', NULL, 'pharmacy', 'trade', true, true, true, 200, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('stockist', 'Stockist / Distributor', 'trade', NULL, 'stockist', 'trade', true, true, true, 210, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('manufacturer', 'Manufacturer / Brand Owner', 'trade', NULL, 'manufacturer', 'trade', true, true, false, 220, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('customer', 'Individual Customer', 'customers_others', NULL, 'customer', 'none', false, false, false, 230, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)),
  ('other', 'Other', 'customers_others', NULL, 'other', 'other', false, true, false, 240, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE
  `label` = VALUES(`label`),
  `categoryGroup` = VALUES(`categoryGroup`),
  `discipline` = VALUES(`discipline`),
  `roleKey` = VALUES(`roleKey`),
  `profileKind` = VALUES(`profileKind`),
  `sortOrder` = VALUES(`sortOrder`);

-- Existing names split into first and last (the full name stays as it is).
UPDATE `User`
SET `firstName` = LEFT(SUBSTRING_INDEX(`name`, ' ', 1), 80),
    `lastName` = CASE WHEN LOCATE(' ', `name`) > 0 THEN LEFT(TRIM(SUBSTRING(`name`, LOCATE(' ', `name`) + 1)), 80) ELSE NULL END
WHERE `firstName` IS NULL;

-- A professional who has not sent everything yet was "pending" with no
-- submitted date; that is now "incomplete".
UPDATE `User` u
JOIN `UserType` t ON t.`id` = u.`userTypeId`
SET u.`verificationStatus` = 'incomplete'
WHERE t.`requiresVerification` = true
  AND u.`verificationStatus` = 'pending'
  AND u.`verificationSubmittedAt` IS NULL;

