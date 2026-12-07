// `pnpm db:remove-top-brands`: removes every Top Brands product (everything
// that is not a Build Your Brand item). A product an order points to is
// hidden instead of deleted. Details in src/server/launch/remove-top-brands.ts.
// Safe to repeat. Runs once by itself on the test address's start-up
// (scripts/hostinger-start.mjs).
import { existsSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { removeTopBrandProducts } from "../src/server/launch/remove-top-brands";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

async function main(): Promise<void> {
  const result = await removeTopBrandProducts(db, process.env.STORAGE_DIR ?? "storage");
  console.info(
    `Top Brands products: ${result.deleted} removed, ${result.hidden} hidden (used by an order), ${result.filesRemoved} photo file(s) removed.`,
  );
}

main().finally(() => db.$disconnect());
