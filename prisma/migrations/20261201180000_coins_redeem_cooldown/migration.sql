-- Saatvik Coins redeem limits (client, 1 December 2026): at most 500 coins on
-- an order's products, then a 7-day wait before coins can be used on products
-- again. Course seats have no limit and don't start the wait.

-- How many of an order's coins went on products and ebooks (not courses).
ALTER TABLE `Order` ADD COLUMN `storeCoinsRedeemed` INTEGER NOT NULL DEFAULT 0;

-- Orders placed before today: every coin used was on products or ebooks
-- unless the order had a course; count those, so the wait applies to them.
UPDATE `Order` o
SET o.`storeCoinsRedeemed` = o.`coinsRedeemed`
WHERE o.`coinsRedeemed` > 0
  AND NOT EXISTS (SELECT 1 FROM `OrderItem` i WHERE i.`orderId` = o.`id` AND i.`kind` = 'course');

-- The saved rules: the old 5,000 placeholder cap becomes 500. A cap the admin
-- set to something else is left alone. The wait (redeemCooldownDays) falls
-- back to 7 days when read.
UPDATE `Setting`
SET `value` = JSON_SET(`value`, '$.maxRedeemCoins', 500)
WHERE `key` = 'coins.rules'
  AND JSON_EXTRACT(`value`, '$.maxRedeemCoins') = 5000;
