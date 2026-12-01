-- Product sizes (client, 1 December 2026): one medicine in several packs,
-- e.g. Chyawanprash - Regular in 1 kg and 500 gm. Each size stays its own
-- product (pack size, prices, minimums, stock); sizeOfId links a size to the
-- main product, and the shop and Build Your Brand show the group as one
-- product with a size picker.
ALTER TABLE `Product` ADD COLUMN `sizeOfId` INTEGER NULL;
CREATE INDEX `Product_sizeOfId_idx` ON `Product`(`sizeOfId`);
ALTER TABLE `Product` ADD CONSTRAINT `Product_sizeOfId_fkey` FOREIGN KEY (`sizeOfId`) REFERENCES `Product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- The client's list loaded each pack as its own product with the same name
-- (Chyawanprash - Regular 1 kg and 500 gm, and so on): link them, the first
-- one added being the main product. Sample products are left alone.
UPDATE `Product` p
JOIN (
  SELECT `name`, `brandId`, MIN(`id`) AS `mainId`
  FROM `Product`
  WHERE `isSample` = false
  GROUP BY `name`, `brandId`
  HAVING COUNT(*) > 1
) g ON p.`name` = g.`name` AND p.`brandId` <=> g.`brandId`
SET p.`sizeOfId` = g.`mainId`
WHERE p.`id` <> g.`mainId` AND p.`isSample` = false;
