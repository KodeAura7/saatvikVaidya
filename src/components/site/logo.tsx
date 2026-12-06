import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { shell } from "@/content/shell";
import logoMark from "../../../public/brand/logo-mark.png";

export type LogoProps = {
  /** `light` for the dark footer band (the mark and slogan turn white). */
  tone?: "default" | "light";
  /** Kept for API compatibility; the logo always carries "Empowering Doctors!" now. */
  tagline?: boolean;
  /** Kept for API compatibility; every logo is the slogan version now. */
  slogan?: boolean;
  /** Render the logo only, not wrapped in a home link (sign-in modal). */
  asLink?: boolean;
  /** Load eagerly (the header logo is above the fold). */
  priority?: boolean;
  /** Size the mark image; the default is the header size (38 / 42 / 48 px tall). */
  imageClassName?: string;
  className?: string;
};

/**
 * The client's logo, used on every screen: the mark without the Hindi slogan
 * (public/brand/logo-mark.png) with "Empowering Doctors!" as text under it,
 * between an orange and a green rule. The same artwork for emails, invoices
 * and the coming-soon page is public/brand/logo-full.png.
 */
export function Logo({
  tone = "default",
  asLink = true,
  priority = false,
  imageClassName,
  className,
}: LogoProps) {
  const light = tone === "light";
  const content = (
    <>
      <Image
        src={logoMark}
        alt={asLink ? "" : shell.header.logoAlt}
        priority={priority}
        sizes="160px"
        className={cn(
          "h-9.5 w-auto object-contain sm:h-10.5 md:h-12",
          light && "opacity-95 brightness-0 invert",
          imageClassName,
        )}
      />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 border-t-2 border-b-2 border-t-logo-orange border-b-logo-green py-px text-center font-heading text-[9px] leading-tight font-extrabold tracking-[0.06em] whitespace-nowrap sm:text-[10px] md:mt-1 md:text-[11px]",
          light ? "text-white" : "text-ink",
        )}
      >
        {shell.brand.slogan}
      </span>
    </>
  );
  const frame = "inline-flex w-max shrink-0 flex-col items-stretch rounded-md";
  if (!asLink) return <span className={cn(frame, className)}>{content}</span>;
  return (
    <Link
      href="/"
      aria-label={shell.brand.homeLabel}
      // A logotype, which WCAG 1.4.3 exempts from contrast minimums;
      // accessibility tests skip [data-logo] for that reason.
      data-logo=""
      className={cn(frame, className)}
    >
      {content}
    </Link>
  );
}
