// The start command on Hostinger (`pnpm start:hostinger`). Hostinger's Business
// plan has no terminal, so the database set-up that a person would type by
// hand runs here, every time the app starts, then the site starts.
//
//   1. `prisma migrate deploy`: creates or updates the tables (safe to repeat).
//   2. Only while the database lacks the seeded "customer" user type (a new
//      or emptied database):
//      `db:seed` and `db:seed:catalogue` (settings, home page content, user
//      types and the product list). Re-running `db:seed` resets the user
//      types, so it is not repeated once they exist. The database decides
//      (scripts/db-is-seeded.ts), not a marker file, so a reused STORAGE_DIR
//      can't skip it.
//   3. `admin:create` when ADMIN_EMAIL and ADMIN_PASSWORD are set, once per
//      admin email. Delete both ADMIN_ lines after the first sign-in.
//   4. On the test address only (database name with "test" or "staging"),
//      once: `db:remove-top-brands`, which empties the Top Brands shop
//      (December 2026). Products added in the admin afterwards stay.
//   5. `next start`.
//
// With `--setup-only` it does steps 1 to 4 and stops (no `next start`). That is
// for hosts whose form has no Start command box: the Build command is then
// `pnpm run build:hostinger`, which builds the site and runs this set-up.
// If the database or storage settings are missing when the set-up was asked
// for, it stops with an error, so the build fails and says why instead of
// putting up a site whose every page fails (seen on the live site, Nov 2026).
//
// What was done is also recorded in `.setup/` inside STORAGE_DIR (the uploads
// folder, outside the website folder), so it survives a redeploy. Delete that
// folder with the File Manager to run the first-start steps again. If a step
// fails the site does not start, and the log shows why.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

function run(label, args) {
  console.info(`[setup] ${label}`);
  const result = spawnSync("pnpm", args, { stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`[setup] "${label}" failed, so the site was not started.`);
    process.exit(result.status ?? 1);
  }
}

const setupOnly = process.argv.includes("--setup-only");
// `pnpm build` runs this with --if-enabled, so the set-up only happens where
// RUN_DB_SETUP=true is set (the Hostinger app), never in local or test builds.
if (process.argv.includes("--if-enabled") && process.env.RUN_DB_SETUP !== "true") process.exit(0);
const storage = process.env.STORAGE_DIR;
const missing = ["DATABASE_URL", "STORAGE_DIR"].filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(
    `[setup] ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not set, so the database set-up can't run. ` +
      "Add them to the app's environment variables (they must be there at build time too) and redeploy.",
  );
  process.exit(1);
}
const marks = join(storage, ".setup");
mkdirSync(marks, { recursive: true });
const done = (name) => existsSync(join(marks, name));
const mark = (name) => writeFileSync(join(marks, name), `${new Date().toISOString()}\n`);

const summary = [];
run("Updating the database tables", ["db:deploy"]);
summary.push("tables up to date");

const seededCheck = spawnSync("pnpm", ["exec", "tsx", "scripts/db-is-seeded.ts"], { stdio: "inherit" });
if (seededCheck.status !== 0 && seededCheck.status !== 10) {
  console.error("[setup] Could not check the database for its starting content.");
  process.exit(seededCheck.status ?? 1);
}
if (seededCheck.status === 10) {
  run("Loading the settings and home page content", ["db:seed"]);
  run("Loading the product list", ["db:seed:catalogue"]);
  mark("seeded");
  summary.push("starting content loaded");
} else {
  summary.push("starting content already there");
}

// Idempotent: adds the Dr. Talk tag library to a database that was seeded
// before it existed (the full seed is not re-run on a live database).
run("Loading the Dr. Talk tag library", ["db:seed:tags"]);

const email = process.env.ADMIN_EMAIL;
if (email && process.env.ADMIN_PASSWORD) {
  const name = `admin-${createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 16)}`;
  if (!done(name)) {
    run("Creating the admin account", ["admin:create"]);
    mark(name);
    summary.push("admin account created");
  } else {
    console.info("[setup] The admin account was already created. Remove the ADMIN_ lines.");
  }
}

// The test address's database name has "test" or "staging" in it
// (src/server/site-check.ts); the live site's never does.
let databaseName = "";
try {
  databaseName = decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1));
} catch {
  databaseName = "";
}
if (/test|staging/i.test(databaseName) && !done("top-brands-removed")) {
  run("Removing the Top Brands products", ["db:remove-top-brands"]);
  mark("top-brands-removed");
  summary.push("Top Brands products removed");
}

if (setupOnly) {
  console.info(`[setup] Database set-up finished: ${summary.join(", ")}.`);
  process.exit(0);
}

console.info(`[setup] ${summary.join(", ")}. Starting the site`);
const server = spawn("pnpm", ["start"], { stdio: "inherit" });
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
