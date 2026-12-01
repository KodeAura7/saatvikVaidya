-- AlterTable: the highest MRP per pack a Build Your Brand buyer may print.
ALTER TABLE `Product` ADD COLUMN `brandMaxMrpPaise` INTEGER NULL;

-- Start every product with a branded price at 10 times that price.
UPDATE `Product` SET `brandMaxMrpPaise` = `brandUnitPricePaise` * 10 WHERE `brandUnitPricePaise` IS NOT NULL;
