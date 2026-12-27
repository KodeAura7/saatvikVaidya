-- CreateTable
CREATE TABLE `Tag` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(120) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `mergedIntoId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Tag_name_key`(`name`),
    INDEX `Tag_active_name_idx`(`active`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TagAlias` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tagId` INTEGER NOT NULL,
    `alias` VARCHAR(160) NOT NULL,

    UNIQUE INDEX `TagAlias_alias_key`(`alias`),
    INDEX `TagAlias_tagId_idx`(`tagId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TagGroup` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(64) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `name` VARCHAR(120) NOT NULL,

    UNIQUE INDEX `TagGroup_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TagGroupMember` (
    `tagId` INTEGER NOT NULL,
    `groupId` INTEGER NOT NULL,

    INDEX `TagGroupMember_groupId_idx`(`groupId`),
    PRIMARY KEY (`tagId`, `groupId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ThreadTag` (
    `threadId` INTEGER NOT NULL,
    `tagId` INTEGER NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,

    INDEX `ThreadTag_tagId_idx`(`tagId`),
    PRIMARY KEY (`threadId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TagMiss` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `term` VARCHAR(120) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 1,
    `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `TagMiss_term_key`(`term`),
    INDEX `TagMiss_count_idx`(`count`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SearchAlias` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `variant` VARCHAR(160) NOT NULL,
    `canonical` VARCHAR(160) NOT NULL,

    UNIQUE INDEX `SearchAlias_variant_key`(`variant`),
    INDEX `SearchAlias_canonical_idx`(`canonical`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Tag` ADD CONSTRAINT `Tag_mergedIntoId_fkey` FOREIGN KEY (`mergedIntoId`) REFERENCES `Tag`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TagAlias` ADD CONSTRAINT `TagAlias_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `Tag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TagGroupMember` ADD CONSTRAINT `TagGroupMember_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `Tag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TagGroupMember` ADD CONSTRAINT `TagGroupMember_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `TagGroup`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThreadTag` ADD CONSTRAINT `ThreadTag_threadId_fkey` FOREIGN KEY (`threadId`) REFERENCES `Thread`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThreadTag` ADD CONSTRAINT `ThreadTag_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `Tag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Dr. Talk topics: the flat list of 12 from the spec. Old topics are mapped
-- to the nearest new one (so no talk loses its topic), then removed. The
-- "general" row is kept (renamed) so existing links to it keep working.
INSERT INTO `ThreadCategory` (`key`, `sortOrder`, `active`, `name`, `updatedAt`) VALUES
  ('clinical-discussion', 10, true, 'Clinical Discussion', NOW(3)),
  ('case-study', 20, true, 'Case Study', NOW(3)),
  ('ask-a-question', 30, true, 'Ask a Question', NOW(3)),
  ('medicines-formulations', 40, true, 'Medicines & Formulations', NOW(3)),
  ('panchakarma-therapies', 50, true, 'Panchakarma & Therapies', NOW(3)),
  ('diet-lifestyle', 60, true, 'Diet & Lifestyle', NOW(3)),
  ('books-classical-references', 70, true, 'Books & Classical References', NOW(3)),
  ('research-evidence', 80, true, 'Research & Evidence', NOW(3)),
  ('learning-education', 90, true, 'Learning & Education', NOW(3)),
  ('practice-hospital-management', 100, true, 'Practice & Hospital Management', NOW(3)),
  ('ayush-news-updates', 110, true, 'AYUSH News & Updates', NOW(3))
ON DUPLICATE KEY UPDATE `key` = `key`;

UPDATE `ThreadCategory` SET `name` = 'General Professional Discussion', `sortOrder` = 120, `active` = true
  WHERE `key` = 'general';
INSERT INTO `ThreadCategory` (`key`, `sortOrder`, `active`, `name`, `updatedAt`)
  SELECT 'general', 120, true, 'General Professional Discussion', NOW(3) FROM DUAL
  WHERE NOT EXISTS (SELECT 1 FROM `ThreadCategory` WHERE `key` = 'general');

UPDATE `Thread` t
  JOIN `ThreadCategory` old ON old.`id` = t.`categoryId`
  JOIN `ThreadCategory` target ON target.`key` = CASE old.`key`
      WHEN 'lifestyle-diseases' THEN 'diet-lifestyle'
      ELSE 'clinical-discussion' END
  SET t.`categoryId` = target.`id`
  WHERE old.`key` IN ('kidney-care', 'womens-health', 'lifestyle-diseases', 'digestive-health', 'skin-hair', 'joint-bone', 'mental-wellness');

DELETE FROM `ThreadCategory`
  WHERE `key` IN ('kidney-care', 'womens-health', 'lifestyle-diseases', 'digestive-health', 'skin-hair', 'joint-bone', 'mental-wellness');
