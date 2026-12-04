-- AlterTable
ALTER TABLE `ThreadReply` ADD COLUMN `parentId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `ThreadReply_parentId_createdAt_idx` ON `ThreadReply`(`parentId`, `createdAt`);

-- AddForeignKey
ALTER TABLE `ThreadReply` ADD CONSTRAINT `ThreadReply_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `ThreadReply`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
