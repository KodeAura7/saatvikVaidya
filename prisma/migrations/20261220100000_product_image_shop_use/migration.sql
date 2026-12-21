-- A photo says itself whether the shop shows it ("main" or "gallery"); there
-- are no separate general photos any more: on a Build Your Brand product every
-- photo belongs to a template (variant).
ALTER TABLE `ProductImage` ADD COLUMN `shopUse` VARCHAR(8) NULL;

-- Build Your Brand products with general photos but no template get one.
INSERT INTO `ProductVariant` (`productId`, `key`, `name`, `style`, `sortOrder`)
SELECT DISTINCT p.`id`, 'classic-green', 'Default', 'classic-green', 10
FROM `Product` p
JOIN `ProductImage` i ON i.`productId` = p.`id` AND i.`variant` IS NULL
WHERE p.`brandEligible` = 1
  AND NOT EXISTS (SELECT 1 FROM `ProductVariant` v WHERE v.`productId` = p.`id`);

-- Today's shop photos: the general ones. The first by order is the main one.
UPDATE `ProductImage` i
SET i.`shopUse` = CASE WHEN i.`id` = (
    SELECT first_id FROM (
      SELECT g.`productId` AS pid,
             (SELECT g2.`id` FROM `ProductImage` g2
              WHERE g2.`productId` = g.`productId` AND g2.`variant` IS NULL
              ORDER BY g2.`sortOrder`, g2.`id` LIMIT 1) AS first_id
      FROM `ProductImage` g WHERE g.`variant` IS NULL GROUP BY g.`productId`
    ) firsts WHERE firsts.pid = i.`productId`
  ) THEN 'main' ELSE 'gallery' END
WHERE i.`variant` IS NULL;

-- Then general photos of a Build Your Brand product move onto its first template.
UPDATE `ProductImage` i
JOIN `Product` p ON p.`id` = i.`productId` AND p.`brandEligible` = 1
SET i.`variant` = (
  SELECT v.`key` FROM `ProductVariant` v WHERE v.`productId` = i.`productId`
  ORDER BY v.`sortOrder`, v.`key` LIMIT 1)
WHERE i.`variant` IS NULL;
