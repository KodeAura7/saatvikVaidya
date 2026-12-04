-- AlterTable: new products start with a minimum order of 3 pieces.
ALTER TABLE `Product` ALTER COLUMN `moq` SET DEFAULT 3;

-- Every existing product needs at least 3 pieces per order. Higher minimums
-- the admin already set are kept.
UPDATE `Product` SET `moq` = 3 WHERE `moq` < 3;
