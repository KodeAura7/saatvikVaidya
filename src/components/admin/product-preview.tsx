"use client";

import { useState } from "react";
import { Eye, ExternalLink } from "lucide-react";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { buttonClasses } from "@/components/ui/button";
import { admin as copy } from "@/content/admin";

const text = copy.catalogue.preview;

/**
 * "Preview" button: shows the product's real page on the site in a modal, at
 * phone or desktop width. Only live (active) products have a page to show.
 */
export function ProductPreview({
  name,
  href,
}: {
  name: string;
  /** The product's public address, or null when it is hidden from the site. */
  href: string | null;
}) {
  const [width, setWidth] = useState<"phone" | "desktop">("desktop");
  return (
    <Modal>
      <ModalTrigger
        disabled={!href}
        title={href ? undefined : text.hidden}
        aria-label={`${text.button} ${name}`}
        className={buttonClasses({ variant: "secondary", size: "sm", className: "md:min-h-8 md:gap-0 md:px-2" })}
      >
        <Eye aria-hidden className="size-4" />
        <span className="md:sr-only">{text.button}</span>
      </ModalTrigger>
      {href && (
        <ModalContent
          title={text.title(name)}
          description={text.description}
          className="sm:w-[min(1100px,calc(100%-40px))]"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {(["desktop", "phone"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={width === mode}
                onClick={() => setWidth(mode)}
                className={buttonClasses({
                  variant: width === mode ? "primary" : "secondary",
                  size: "sm",
                })}
              >
                {mode === "desktop" ? "Desktop" : "Phone"}
              </button>
            ))}
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: "link", size: "sm" })}
            >
              {text.openNew}
              <ExternalLink aria-hidden className="size-4" />
            </a>
          </div>
          <div className="flex justify-center rounded-lg border border-line bg-surface-alt">
            <iframe
              title={text.title(name)}
              src={href}
              className={
                width === "phone"
                  ? "h-[70dvh] w-[390px] max-w-full bg-surface"
                  : "h-[70dvh] w-full bg-surface"
              }
            />
          </div>
        </ModalContent>
      )}
    </Modal>
  );
}
