import type { Metadata } from "next";
import { PartnerExplorer } from "@/components/site/partner/partner-explorer";
import { portalPages } from "@/content/portal-pages";
import { getSetting } from "@/server/content/settings";

const copy = portalPages.partner;

export const metadata: Metadata = { title: copy.metaTitle };

/**
 * Partner & Grow, in the client's v10 look: three partnership tracks with
 * their options, support and terms. Online enquiries are not open yet.
 */
export default async function PartnerPage() {
  const phone = await getSetting("contact.phone");
  return <PartnerExplorer phone={phone} />;
}
