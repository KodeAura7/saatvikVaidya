-- Admin chooses which pages list a product form in the category rail:
-- Top Brands and/or Build Your Brand. Existing categories stay on both.
ALTER TABLE `Category`
  ADD COLUMN `showInTopBrands` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `showInBuildBrand` BOOLEAN NOT NULL DEFAULT true;
