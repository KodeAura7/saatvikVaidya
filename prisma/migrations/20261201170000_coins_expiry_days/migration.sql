-- Saatvik Coins now last 60 days, not 60 months (client, 1 December 2026).
-- The rule itself is the "coins.rules" setting: rows saved with
-- `expiryMonths` fall back to the 60-day default when read. Here the seeded
-- home text is brought in line, only where the admin hasn't changed it.
UPDATE `HomeSection`
SET `description` = 'Earn 1,000 Saatvik Coins on an eligible ₹10,000 order. Redeem them on upcoming orders within 60 days.'
WHERE `key` = 'coins'
  AND `description` = 'Earn 1,000 Saatvik Coins on an eligible ₹10,000 order. Redeem them on upcoming orders within 60 months.';

UPDATE `Offer`
SET `body` = 'Reward value ₹100 • Valid for 60 days'
WHERE `key` = 'saatvik-rewards'
  AND `body` = 'Reward value ₹100 • Valid for 60 months';
