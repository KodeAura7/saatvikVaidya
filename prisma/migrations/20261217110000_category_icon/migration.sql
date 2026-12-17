-- AlterTable
ALTER TABLE `Category` ADD COLUMN `icon` MEDIUMTEXT NULL;

-- The icons the rail already showed, now stored on each category.
UPDATE `Category` SET `icon` = CASE `key`
  WHEN 'vati-gutika' THEN 'tablet' WHEN 'guggulu' THEN 'tablet' WHEN 'herbal-tablets' THEN 'tablet' WHEN 'tablet' THEN 'tablet'
  WHEN 'capsule' THEN 'capsule' WHEN 'capsules' THEN 'capsule'
  WHEN 'asava-arishta' THEN 'liquids' WHEN 'kwath' THEN 'liquids' WHEN 'syrup' THEN 'liquids' WHEN 'juice' THEN 'liquids' WHEN 'liquid' THEN 'liquids'
  WHEN 'churna' THEN 'powder' WHEN 'bhasma' THEN 'powder' WHEN 'powder' THEN 'powder'
  WHEN 'taila-ghrita' THEN 'oil' WHEN 'oils' THEN 'oil'
  WHEN 'avaleha' THEN 'paste'
  WHEN 'wellness' THEN 'tea'
  WHEN 'personal-care' THEN 'care'
  WHEN 'kits' THEN 'sets' WHEN 'set' THEN 'sets'
  WHEN 'kupipakwa' THEN 'other'
  ELSE NULL END
WHERE `kind` = 'FORM' AND `icon` IS NULL;
