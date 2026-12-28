"use server";

import { headers } from "next/headers";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { emailVerified as copy } from "@/content/email-verified";
import { emailVerifiedPath, safeNextPath } from "@/lib/auth-routes";
import { formValues, type FormState } from "@/server/admin/form";
import { auth } from "@/server/auth";
import { isPlaceholderEmail } from "@/server/auth/placeholder-email";
import { getSession } from "@/server/auth/session";

// "Resend link" for the verification email, from the banner (signed in) and
// from the link's landing page (maybe signed out, on another device). Better
// Auth's /send-verification-email does the sending; the policy plugin limits
// it per IP and per address. Signed out, the reply is the same whether or not
// the address has an account that needs verifying.

const emailField = z.string().trim().toLowerCase().max(191).pipe(z.email());

export async function resendVerificationAction(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formValues(formData);
  const callbackURL = emailVerifiedPath(safeNextPath(values.next));
  const session = await getSession();

  let email: string;
  if (session) {
    if (session.user.emailVerified) {
      return { status: "success", message: copy.page.success.lead };
    }
    if (isPlaceholderEmail(session.user.email)) {
      return { status: "error", message: copy.resendErrors.failed };
    }
    email = session.user.email;
  } else {
    const parsed = emailField.safeParse(values.email);
    if (!parsed.success) {
      return { status: "error", message: copy.resendErrors.invalidEmail };
    }
    email = parsed.data;
  }

  try {
    await auth.api.sendVerificationEmail({
      body: { email, callbackURL },
      headers: await headers(),
    });
  } catch (error) {
    if (!isAPIError(error)) throw error;
    if (error.status === "TOO_MANY_REQUESTS") {
      return { status: "error", message: copy.resendErrors.tooMany };
    }
    // Signed out, any other failure looks like success (no enumeration).
    if (session) return { status: "error", message: copy.resendErrors.failed };
  }
  return {
    status: "success",
    message: session ? copy.banner.sent(email) : copy.anonymous.sent(email),
  };
}
