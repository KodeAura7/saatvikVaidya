// `pnpm db:remove-samples`: removes the seeded "Sample" products from the
// site. A sample that an order still points to cannot be deleted, so it is
// hidden instead (active = false). Safe to repeat.
import { existsSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

async function main(): Promise<void> {
  const samples = await db.product.findMany({ where: { isSample: true }, select: { id: true, name: true } });
  let removed = 0;
  let hidden = 0;
  for (const sample of samples) {
    try {
      await db.product.delete({ where: { id: sample.id } });
      removed += 1;
    } catch {
      await db.product.update({ where: { id: sample.id }, data: { active: false } });
      hidden += 1;
      console.log(`Hidden (used by an order): ${sample.name}`);
    }
  }
  console.log(`Sample products: ${removed} removed, ${hidden} hidden.`);
}

main().finally(() => db.$disconnect());
