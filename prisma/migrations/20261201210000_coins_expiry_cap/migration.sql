-- Saatvik Coins last at most 60 days (client, 1 December 2026). Coins earned
-- before the 60-day rule were given 60 months (or no end at all, when the
-- admin chose "never"); bring every credit down to 60 days from the day it was
-- earned. Debits have no expiry and are left alone.
UPDATE `CoinLedger`
SET `expiresAt` = DATE_ADD(`createdAt`, INTERVAL 60 DAY)
WHERE `amount` > 0
  AND (`expiresAt` IS NULL OR `expiresAt` > DATE_ADD(`createdAt`, INTERVAL 60 DAY));

-- A saved rule of 0 ("never") or more than 60 days becomes 60.
UPDATE `Setting`
SET `value` = JSON_SET(`value`, '$.expiryDays', 60)
WHERE `key` = 'coins.rules'
  AND (JSON_EXTRACT(`value`, '$.expiryDays') < 1 OR JSON_EXTRACT(`value`, '$.expiryDays') > 60);
