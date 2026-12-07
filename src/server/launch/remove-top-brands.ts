import { rm } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";

// Removing every Top Brands product (`pnpm db:remove-top-brands`, and once on
// the test address's start-up, scripts/hostinger-start.mjs). Top Brands are
// the products that are not Build Your Brand items (brandEligible = false);
// Build Your Brand items are left alone.
//
// - A product that an order points to is hidden (active = false), so the
//   order history keeps its link; every other one is deleted, with its
//   photos, sizes, price tiers and carts (cascades), and its photo files.
// - The stock item of a deleted product is deleted too (its batches and
//   movements go with it). Not imported from src/server/inventory, which is
//   server-only.
//
// Safe to repeat.

type Db = PrismaClient;

export type RemoveTopBrandsResult = { deleted: number; hidden: number; filesRemoved: number };

export async function removeTopBrandProducts(db: Db, storageDir: string): Promise<RemoveTopBrandsResult> {
  const products = await db.product.findMany({
    where: { brandEligible: false },
    select: { id: true, _count: { select: { orderItems: true } } },
  });
  const hideIds = products.filter((p) => p._count.orderItems > 0).map((p) => p.id);
  const deleteIds = products.filter((p) => p._count.orderItems === 0).map((p) => p.id);

  const images = await db.productImage.findMany({
    where: { productId: { in: deleteIds } },
    select: { fileKey: true },
  });

  await db.$transaction(
    async (tx) => {
      if (hideIds.length > 0) {
        await tx.product.updateMany({ where: { id: { in: hideIds } }, data: { active: false, featured: false } });
      }
      if (deleteIds.length > 0) {
        // Sizes point at their main product; unlink first so the order of
        // deletes doesn't matter.
        await tx.product.updateMany({ where: { sizeOfId: { in: deleteIds } }, data: { sizeOfId: null } });
        await tx.stockItem.deleteMany({ where: { kind: "finished", productId: { in: deleteIds } } });
        await tx.product.deleteMany({ where: { id: { in: deleteIds } } });
      }
    },
    { timeout: 120_000 },
  );

  const root = resolve(storageDir);
  let filesRemoved = 0;
  for (const { fileKey } of images) {
    const path = resolve(root, fileKey);
    if (!path.startsWith(`${root}${sep}`)) continue;
    await rm(path, { force: true });
    filesRemoved += 1;
  }
  return { deleted: deleteIds.length, hidden: hideIds.length, filesRemoved };
}
