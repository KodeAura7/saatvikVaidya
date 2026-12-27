import "server-only";
import type { VerificationStatusValue } from "@/lib/verification";
import { db } from "@/server/db";
import { isPlaceholderEmail } from "./placeholder-email";

export type AccountView = {
  name: string;
  /** E.164 ("+919876543210"), or null for email-only accounts. */
  phoneNumber: string | null;
  phoneNumberVerified: boolean;
  /** Null when the account only has the phone placeholder email. */
  email: string | null;
  emailVerified: boolean;
  userTypeLabel: string;
  isProfessional: boolean;
  verificationStatus: VerificationStatusValue;
  marketingOptIn: boolean;
  notifyOrderSms: boolean;
  notifyOrderEmail: boolean;
  /** False for phone-code accounts that never set a password. */
  hasPassword: boolean;
};

/**
 * What the /account page shows, read fresh from the database. The phone
 * placeholder email (see placeholder-email.ts) is never shown.
 */
export async function readAccount(userId: string): Promise<AccountView | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      phoneNumber: true,
      phoneNumberVerified: true,
      email: true,
      emailVerified: true,
      verificationStatus: true,
      marketingOptIn: true,
      notifyOrderSms: true,
      notifyOrderEmail: true,
      accounts: {
        where: { providerId: "credential", password: { not: null } },
        select: { id: true },
        take: 1,
      },
      userType: { select: { label: true, isProfessional: true } },
    },
  });
  if (!user) return null;
  const placeholder = isPlaceholderEmail(user.email);
  return {
    name: user.name,
    phoneNumber: user.phoneNumber,
    phoneNumberVerified: user.phoneNumberVerified,
    email: placeholder ? null : user.email,
    emailVerified: placeholder ? false : user.emailVerified,
    userTypeLabel: user.userType.label,
    isProfessional: user.userType.isProfessional,
    verificationStatus: user.verificationStatus,
    marketingOptIn: user.marketingOptIn,
    notifyOrderSms: user.notifyOrderSms,
    notifyOrderEmail: user.notifyOrderEmail,
    hasPassword: user.accounts.length > 0,
  };
}
