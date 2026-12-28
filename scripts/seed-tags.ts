// `pnpm db:seed:tags`: loads the Dr. Talk tag library (20 groups, 457 tags,
// aliases and search aliases) into an existing database. Safe to repeat: it
// only adds what is missing, so admin edits (renames, merges, deactivated
// tags) are kept. The full `db:seed` does this too, but it is not re-run on a
// live database, so the Hostinger start-up runs this step on every deploy.
import { existsSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedTagLibrary } from "../src/server/seed/tags";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

db.$transaction((tx) => seedTagLibrary(tx), { timeout: 120_000 })
  .then(async () => {
    console.info("Tag library is up to date.");
    await db.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await db.$disconnect();
    process.exit(1);
  });
