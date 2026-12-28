import type { PrismaClient } from "@/generated/prisma/client";
import { profileKindOf } from "@/lib/categories";
import { profileFieldsFor } from "@/lib/professional-profile";
import { saveProfileDraft } from "@/server/verification/profile";

/** Valid values for every required field of a category's Step 2 form. */
export function requiredProfileValues(userTypeKey: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of profileFieldsFor(profileKindOf(userTypeKey))) {
    if (!field.required) continue;
    values[field.key] =
      field.type === "select"
        ? (field.options?.[0] ?? "")
        : field.type === "email"
          ? "office@example.test"
          : field.type === "number"
            ? "2020"
            : `Test ${field.key}`;
  }
  return values;
}

/** Saves a complete Step 2 draft for a user (documents are separate). */
export async function fillProfile(db: PrismaClient, userId: string): Promise<void> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { userType: { select: { key: true } } },
  });
  const result = await saveProfileDraft(userId, requiredProfileValues(user.userType.key));
  if (!result.ok) throw new Error(`profile not saved: ${result.error}`);
}
