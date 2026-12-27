import type { PrismaClient } from "@/generated/prisma/client";
import { testDatabaseUrl } from "./test-database";

/** Throws unless `db` is connected to the test database. */
export async function assertTestDatabase(db: PrismaClient): Promise<void> {
  const [{ name }] = await db.$queryRaw<
    { name: string }[]
  >`SELECT DATABASE() AS name`;
  const expected = new URL(testDatabaseUrl()).pathname.slice(1);
  if (name !== expected) {
    throw new Error(`Refusing to clear "${name}": not the test database.`);
  }
}

/**
 * Empties invoices and their numbering, orders, carts and addresses, the admin log, professional documents
 * and decisions, and the user, session, account, verification and rate-limit
 * tables.
 */
export async function clearAuthTables(db: PrismaClient): Promise<void> {
  await assertTestDatabase(db);
  await db.$transaction([
    // Invoices block deleting their order: credit notes first (they point
    // at invoices), then invoices; their lines go with them.
    db.invoice.deleteMany({ where: { kind: "credit_note" } }),
    db.invoice.deleteMany(),
    db.invoiceSequence.deleteMany(),
    // Order items and payments go with their order, cart items with their
    // cart (onDelete: Cascade).
    db.order.deleteMany(),
    db.cart.deleteMany(),
    db.address.deleteMany(),
    db.adminLog.deleteMany(),
    db.verificationComment.deleteMany(),
    db.professionalDocument.deleteMany(),
    db.session.deleteMany(),
    db.account.deleteMany(),
    db.verification.deleteMany(),
    db.authRateLimit.deleteMany(),
    db.adminInvite.deleteMany(),
    db.notification.deleteMany(),
    // Authenticator secrets go with their users (onDelete: Cascade).
    db.user.deleteMany(),
  ]);
}

/**
 * Empties the settings, user-type, homepage and catalogue tables (and the auth tables,
 * since users point at user types). Only ever runs against the test database
 * (checked, as well as vitest.config.ts forcing it).
 */
export async function clearContentTables(db: PrismaClient): Promise<void> {
  await clearAuthTables(db);
  await db.$transaction([
    // Products first: they point at brands and categories. Images, tiers and
    // practice-area links go with them (onDelete: Cascade).
    // Stock items (with their batches, movements and holds) and recipes.
    db.recipeLine.deleteMany(),
    db.stockItem.deleteMany(),
    db.product.deleteMany(),
    db.ebook.deleteMany(),
    db.settingHistory.deleteMany(),
    db.setting.deleteMany(),
    db.userType.deleteMany(),
    db.homeSection.deleteMany(),
    db.heroSlide.deleteMany(),
    db.statItem.deleteMany(),
    db.reel.deleteMany(),
    db.offer.deleteMany(),
    db.quickAction.deleteMany(),
    db.category.deleteMany(),
    db.brand.deleteMany(),
    db.courseTeaser.deleteMany(),
    db.liveSession.deleteMany(),
    db.feedback.deleteMany(),
    db.whyStep.deleteMany(),
    // Questions and options go with their quiz (onDelete: Cascade).
    db.quiz.deleteMany(),
    db.quizCategory.deleteMany(),
    // Threads keep their rows; their category becomes empty (SetNull).
    db.threadCategory.deleteMany(),
    // Tags go with their thread tags and group members (onDelete: Cascade).
    db.tag.deleteMany(),
    db.tagGroup.deleteMany(),
    db.tagMiss.deleteMany(),
    db.searchAlias.deleteMany(),
    db.learningResource.deleteMany(),
  ]);
}
