-- Dr. Talk: a talk can carry a link (with its thumbnail saved as the talk's
-- image), an admin can pin a talk to the top of Dr. Talk, and the author can
-- pin a talk to the top of their profile.
ALTER TABLE `Thread`
  ADD COLUMN `linkUrl` VARCHAR(500) NULL,
  ADD COLUMN `linkTitle` VARCHAR(200) NULL,
  ADD COLUMN `pinnedAt` DATETIME(3) NULL,
  ADD COLUMN `profilePinnedAt` DATETIME(3) NULL;
