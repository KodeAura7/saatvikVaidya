import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { telHref } from "@/lib/phone";
import { policyLinks, shell } from "@/content/shell";
import { SiteModalButton } from "./site-modals";
import logo from "../../../public/media/home/empowering-doctors.webp";

/** Digits only, with India's 91 added to a bare 10-digit number (wa.me format). */
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export type FooterProps = {
  tagline: string;
  phone: string;
  className?: string;
};

/**
 * The site footer in the client's v10 markup (`.sx-footer`): the logo on a
 * cream plate, the tagline and one row of links. The policy links and the
 * report-a-problem / track-order buttons sit in the same row, so nothing
 * the shop needs is lost.
 */
export function Footer({ tagline, phone, className }: FooterProps) {
  // Rendered at build time; the year updates with each deploy.
  const year = new Date().getFullYear();
  return (
    <footer className={cn("sx-footer", className)}>
      <div className="sx-wrap">
        <div>
          <Link href="/" className="sx-foot-logo" aria-label={shell.brand.homeLabel}>
            <span className="sx-logo">
              <Image src={logo} alt="" width={1254} height={1254} sizes="100px" />
            </span>
          </Link>
          <p>{tagline}</p>
        </div>
        <nav aria-label={shell.footer.mainLabel}>
          <Link href="/why-saatvik">{shell.footer.about}</Link>
          <Link href="/partner">{shell.footer.partner}</Link>
          <a href={telHref(phone)} aria-label={shell.footer.call(phone)}>
            {phone}
          </a>
          <a href={`https://wa.me/${whatsappNumber(phone)}`}>
            {shell.sticky.whatsapp}
          </a>
        </nav>
      </div>
      <div className="sx-wrap sx-foot-legal">
        <p>
          {shell.footer.copyright(year)}. {shell.footer.rights}
        </p>
        <nav aria-label={shell.footer.policiesLabel}>
          <SiteModalButton modal="trackOrder" className="sx-foot-button">
            {shell.footer.trackOrder}
          </SiteModalButton>
          <SiteModalButton modal="reportProblem" className="sx-foot-button">
            {shell.footer.reportProblem}
          </SiteModalButton>
          {policyLinks.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
