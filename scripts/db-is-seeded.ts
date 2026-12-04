// Used by scripts/hostinger-start.mjs: has the starting content been loaded
// into this database? Exit 0 = yes (the seed's "customer" user type exists;
// any row won't do, a migration adds "student" itself), 10 = no, 1 = the
// check failed. The database itself decides, not a marker file, so a new or
// emptied database is always seeded, even when STORAGE_DIR was reused.
import { existsSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

db.userType
  .count({ where: { key: "customer" } })
  .then((count) => {
    process.exitCode = count > 0 ? 0 : 10;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
