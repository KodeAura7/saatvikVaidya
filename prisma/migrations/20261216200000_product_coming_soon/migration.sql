-- A product can be announced before it is on sale: shown as "Coming soon", no
-- price, no buying. Its MRP and professional price may stay 0 until announced.
ALTER TABLE `Product`
  ADD COLUMN `comingSoon` BOOLEAN NOT NULL DEFAULT false;
