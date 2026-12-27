-- AlterTable
ALTER TABLE `Brand`
    ADD COLUMN `proDiscountPercent` INTEGER NULL,
    ADD COLUMN `proDiscountAbovePercent` INTEGER NULL,
    ADD COLUMN `proDiscountThresholdPaise` INTEGER NULL;

-- Top Brands professional pricing (owner decision, spec C1).
UPDATE `Brand` SET `proDiscountPercent` = 40, `proDiscountAbovePercent` = 40, `proDiscountThresholdPaise` = 1000000 WHERE `key` = 'sabka-vaidya';
UPDATE `Brand` SET `proDiscountPercent` = 35, `proDiscountAbovePercent` = 40, `proDiscountThresholdPaise` = 1000000 WHERE `key` IN ('pranacharya', 'flowgra');
