"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { interests as copy } from "@/content/interests";
import { formatNumber } from "@/lib/format";
import { safeNextPath } from "@/lib/auth-routes";
import type { FormState } from "@/server/admin/form";
import { requireUser } from "@/server/auth/session";
import { saveInterests } from "@/server/interests/interests";

// Saves the Step 3 interests. The user comes from the session; only the 14
// known interests are kept; `next` (when given) must be a site path.

export async function saveInterestsAction(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/account/interests");
  let coins: number;
  try {
    coins = await saveInterests(user.id, formData.getAll("interests"));
  } catch {
    return { status: "error", message: copy.errors.failed };
  }
  revalidatePath("/account");
  revalidatePath("/coins");
  const nextValue = formData.get("next");
  const next = typeof nextValue === "string" ? safeNextPath(nextValue) : null;
  if (next) redirect(next);
  return {
    status: "success",
    message: coins > 0 ? copy.savedCoins(formatNumber(coins)) : copy.saved,
  };
}
