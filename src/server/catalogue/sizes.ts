import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

// Product sizes: one medicine in several packs (1 kg and 500 gm). Each size
// is its own Product row with its own pack size, prices, minimums, stock and
// photos, so carts, orders and inventory work per size as before. A size
// points at its main product (Product.sizeOfId); a main product has none.
// Listings show one card per group (the main product, or a size whose main
// is not shown), and product pages show the group as a size picker.

/** One pack a buyer can pick on a product page or see on a card. */
export type SizeOption = {
  id: number;
  slug: string;
  packSize: string;
};

/**
 * Where-clause for listings: main products, and sizes whose main product is
 * not shown (hidden, or not matching `visible`), so a size never disappears
 * along with its main product.
 */
export function listedSizeWhere(visible: Prisma.ProductWhereInput): Prisma.ProductWhereInput {
  return { OR: [{ sizeOfId: null }, { sizeOf: { is: { NOT: visible } } }] };
}

/**
 * The visible sizes of each product's group, smallest MRP first, keyed by
 * the product ids asked for. Products with no other visible size get no
 * entry, so callers can show a picker only when there is a choice.
 */
export async function sizeOptionsFor(
  productIds: number[],
  visible: Prisma.ProductWhereInput,
  client: Prisma.TransactionClient = db,
): Promise<Map<number, SizeOption[]>> {
  const result = new Map<number, SizeOption[]>();
  if (productIds.length === 0) return result;
  const rows = await client.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, sizeOfId: true },
  });
  const groupOf = new Map(rows.map((row) => [row.id, row.sizeOfId ?? row.id]));
  const groups = [...new Set(groupOf.values())];
  const members = await client.product.findMany({
    where: {
      AND: [visible, { OR: [{ id: { in: groups } }, { sizeOfId: { in: groups } }] }],
    },
    orderBy: [{ mrpPaise: "asc" }, { id: "asc" }],
    select: { id: true, slug: true, packSize: true, sizeOfId: true },
  });
  const byGroup = new Map<number, SizeOption[]>();
  for (const member of members) {
    const group = member.sizeOfId ?? member.id;
    const list = byGroup.get(group) ?? [];
    list.push({ id: member.id, slug: member.slug, packSize: member.packSize });
    byGroup.set(group, list);
  }
  for (const [id, group] of groupOf) {
    const options = byGroup.get(group);
    if (options && options.length > 1) result.set(id, options);
  }
  return result;
}
