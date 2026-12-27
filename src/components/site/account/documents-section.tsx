import { Fragment } from "react";
import { ContactPhone } from "@/components/site/account/contact-phone";
import { DocumentUpload } from "@/components/site/account/document-upload";
import { Card } from "@/components/ui/card";
import { verification as documents } from "@/content/verification";
import { formatDate } from "@/lib/format";
import { documentUpload, formatFileSize } from "@/lib/verification";
import type { ProfessionalVerification } from "@/server/verification/documents";

/** Upload cards for each required document. */
export function Documents({ verification }: { verification: ProfessionalVerification }) {
  const locked = verification.status === "approved";
  const byType = new Map(
    verification.documents.map((document) => [document.documentType, document]),
  );
  return (
    <Card as="section" aria-labelledby="account-documents" className="sx-desk-panel mt-0!">
      <h2 id="account-documents" className="font-heading text-h4 text-ink">
        {documents.documentsTitle}
      </h2>
      <p className="mt-1.5 text-sm text-muted">
        {locked
          ? documents.documentsLocked
          : documents.documentsIntro(formatFileSize(documentUpload.maxBytes))}
        {!locked && verification.alternatives && ` ${documents.eitherHint}`}
      </p>
      <ul className="relative mt-5 grid gap-4 md:grid-cols-2">
        {verification.required.map((type, index) => {
          const document = byType.get(type);
          const alternatives = verification.alternatives;
          const showOr =
            alternatives !== null &&
            index > 0 &&
            alternatives.includes(type) &&
            alternatives.includes(verification.required[index - 1]);
          return (
            <Fragment key={type}>
              {showOr && (
                <li
                  aria-hidden="true"
                  className="flex justify-center md:pointer-events-none md:absolute md:left-1/2 md:top-1/2 md:z-10 md:-translate-x-1/2 md:-translate-y-1/2"
                >
                  <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                    {documents.either}
                  </span>
                </li>
              )}
              <DocumentUpload
              documentType={type}
              locked={locked}
              current={
                document
                  ? {
                      id: document.id,
                      fileName: document.fileName,
                      contentType: document.contentType,
                      sizeBytes: document.sizeBytes,
                      uploadedOn: formatDate(document.uploadedAt),
                      verified: document.verifiedAt !== null,
                    }
                  : null
              }
            />
            </Fragment>
          );
        })}
        {verification.phone && (
          <ContactPhone
            number={verification.phone.number}
            fromSignIn={verification.phone.fromSignIn}
            locked={locked}
          />
        )}
      </ul>
    </Card>
  );
}

