-- Dr. Talk feed tabs: named collections of saved talks, and followed topics.
CREATE TABLE `SavedCollection` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` VARCHAR(64) NOT NULL,
  `name` VARCHAR(60) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `SavedCollection_userId_name_key`(`userId`, `name`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `SavedCollection`
  ADD CONSTRAINT `SavedCollection_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `ThreadSave` ADD COLUMN `collectionId` INTEGER NULL;
CREATE INDEX `ThreadSave_collectionId_idx` ON `ThreadSave`(`collectionId`);
ALTER TABLE `ThreadSave`
  ADD CONSTRAINT `ThreadSave_collectionId_fkey` FOREIGN KEY (`collectionId`) REFERENCES `SavedCollection`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE `ThreadTopicFollow` (
  `userId` VARCHAR(64) NOT NULL,
  `categoryId` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `ThreadTopicFollow_categoryId_idx`(`categoryId`),
  PRIMARY KEY (`userId`, `categoryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ThreadTopicFollow`
  ADD CONSTRAINT `ThreadTopicFollow_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `ThreadTopicFollow_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `ThreadCategory`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
