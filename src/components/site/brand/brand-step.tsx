"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  confirmBrandDetailsAction,
  saveBrandDetailsAction,
} from "@/app/(site)/launch/actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { PinAddressFields, type PinAddressNames } from "@/components/site/pin-address-fields";
import { Button } from "@/components/ui/button";
import { brand as copy } from "@/content/brand";
import { brandLogoUpload, isContactNumber, isImageLogo, packagingLimits } from "@/lib/brand";
import { packMrpProblem } from "@/lib/brand-theme";
import { formatPaise } from "@/lib/format";
import { LabelPreview } from "./label-preview";
import { uploadBrandLogo } from "./upload-logo";

const text = copy.brandStep;

/** The MRP typed for each product, shared with the cart lines (the MRP is asked on the item itself). */
const MrpContext = createContext<{
  mrps: Record<string, string>;
  setMrp: (productId: number, value: string) => void;
  errors: Record<string, string>;
  lines: BrandStepLine[];
} | null>(null);

/** The "MRP per pack" field of one cart line; it works inside BrandStep only. */
export function LineMrpField({ productId }: { productId: number }) {
  const context = useContext(MrpContext);
  const id = useId();
  if (!context) return null;
  const line = context.lines.find((item) => item.productId === productId);
  if (!line) return null;
  const error = context.errors[`mrp-${productId}`];
  return (
    <div className="ls-mrp">
      <label htmlFor={`${id}-mrp`}>
        <span>
          {text.mrpTitle} <span className="text-danger">*</span>
        </span>
        <span className="sr-only">{text.mrpLabel(line.name)}</span>
      </label>
      <input
        id={`${id}-mrp`}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={context.mrps[String(productId)] ?? ""}
        onChange={(event) => context.setMrp(productId, event.target.value.replace(/\D/g, "").slice(0, 7))}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-mrp-help`}
      />
      <small id={`${id}-mrp-help`} className={error ? "ls-error" : undefined}>
        {error ?? text.mrpHelp(formatPaise(line.unitPricePaise), formatPaise(line.maxMrpPaise))}
      </small>
    </div>
  );
}

export type BrandStepLine = {
  productId: number;
  name: string;
  /** The product's net rate before bulk tiers, in paise (the least an MRP may be). */
  unitPricePaise: number;
  /** The highest MRP per pack the product allows, in paise (set per product in the admin). */
  maxMrpPaise: number;
  /** MRP saved earlier, in whole rupees. */
  mrp: number | null;
};

/**
 * Step 2 of Build Your Brand: the quantities (drawn by the page, as
 * `quantity`) and the brand details form (brand name, MRP per product,
 * marketed-by address, logo) beside a live label preview and the total. One
 * button saves the brand, uploads the logo, saves the MRPs and goes on to
 * delivery and payment; the server checks everything again.
 */
export function BrandStep({
  quantity,
  summary,
  lines,
  ready,
  profile,
  preview,
}: {
  quantity: ReactNode;
  summary: ReactNode;
  lines: BrandStepLine[];
  /** Every product has an allowed quantity. */
  ready: boolean;
  profile: {
    brandName: string;
    marketedByName: string;
    marketedByAddress: string;
    marketedByPin: string;
    marketedByLocality: string;
    marketedByCity: string;
    marketedByDistrict: string;
    marketedByState: string;
    contactPhone: string;
    contactEmail: string;
    /** The saved logo, when there is one. */
    logo: { src: string; contentType: string } | null;
  } | null;
  /** The first product, for the label preview. */
  preview: { name: string; packSize: string } | null;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const formId = useId();
  const [brandName, setBrandName] = useState(profile?.brandName ?? "");
  const [place, setPlace] = useState<Record<keyof PinAddressNames, string>>({
    address: profile?.marketedByAddress ?? "",
    pincode: profile?.marketedByPin ?? "",
    locality: profile?.marketedByLocality ?? "",
    city: profile?.marketedByCity ?? "",
    district: profile?.marketedByDistrict ?? "",
    state: profile?.marketedByState ?? "",
  });
  const { address, pincode: pin } = place;
  const [legalName, setLegalName] = useState(profile?.marketedByName ?? "");
  const [phone, setPhone] = useState(profile?.contactPhone ?? "");
  const [email, setEmail] = useState(profile?.contactEmail ?? "");
  const [mrps, setMrps] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((line) => [String(line.productId), line.mrp ? String(line.mrp) : ""])),
  );
  const [file, setFile] = useState<File | null>(null);
  // The file already stored for this brand (a failed later step must not upload it again).
  const [uploaded, setUploaded] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // A newly chosen image is previewed from the device; its object URL is let go of when replaced or on leaving.
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);
  function choose(next: File | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = next && isImageLogo(next.type) ? URL.createObjectURL(next) : null;
    setFileUrl(urlRef.current);
    setFile(next);
  }

  const hasLogo = file !== null || profile?.logo != null;
  const logoSrc = fileUrl ?? (profile?.logo && isImageLogo(profile.logo.contentType) ? profile.logo.src : null);
  const complete =
    ready &&
    brandName.trim() !== "" &&
    address.trim() !== "" &&
    legalName.trim() !== "" &&
    /^[1-9]\d{5}$/.test(pin.trim()) &&
    isContactNumber(phone.trim()) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) &&
    lines.every((line) => /^\d+$/.test((mrps[String(line.productId)] ?? "").trim()));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const found: Record<string, string> = {};
    if (!brandName.trim()) found.brandName = text.errors.brandName;
    if (!legalName.trim()) found.marketedByName = text.errors.marketedByName;
    if (!address.trim()) found.marketedByAddress = text.errors.address;
    if (!/^[1-9]\d{5}$/.test(pin.trim())) found.marketedByPin = text.errors.pin;
    if (!isContactNumber(phone.trim())) found.contactPhone = text.errors.phone;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) found.contactEmail = text.errors.email;
    for (const line of lines) {
      const typed = (mrps[String(line.productId)] ?? "").trim();
      const problem = packMrpProblem(/^\d+$/.test(typed) ? Number(typed) : 0, line.unitPricePaise, line.maxMrpPaise);
      if (problem === "missing") found[`mrp-${line.productId}`] = text.errors.mrp.missing;
      if (problem === "low") found[`mrp-${line.productId}`] = text.errors.mrp.low(formatPaise(line.unitPricePaise));
      if (problem === "high") found[`mrp-${line.productId}`] = text.errors.mrp.high(formatPaise(line.maxMrpPaise));
    }
    if (!hasLogo) found.logo = text.logoRequired;
    setErrors(found);
    setMessage(null);
    if (Object.keys(found).length > 0) {
      setMessage(copy.packaging.errors.form);
      return;
    }
    setPending(true);
    try {
      const saved = await saveBrandDetailsAction({
        brandName,
        marketedByName: legalName,
        marketedByAddress: address,
        marketedByPin: pin,
        marketedByLocality: place.locality,
        marketedByCity: place.city,
        marketedByDistrict: place.district,
        marketedByState: place.state,
        contactPhone: phone,
        contactEmail: email,
      });
      if (!saved.ok) {
        setErrors(saved.fieldErrors ?? {});
        setMessage(saved.message);
        return;
      }
      if (file && file !== uploaded) {
        const problem = await uploadBrandLogo(saved.profileId, file);
        if (problem) {
          setErrors({ logo: problem });
          setMessage(problem);
          return;
        }
        setUploaded(file);
      }
      const done = await confirmBrandDetailsAction(mrps);
      if (!done.ok) {
        setErrors(done.fieldErrors ?? {});
        setMessage(done.message);
        return;
      }
      router.push("/launch?step=3");
    } catch {
      setMessage(text.errors.generic);
    } finally {
      setPending(false);
    }
  }

  return (
    <MrpContext.Provider
      value={{ mrps, setMrp: (productId, value) => setMrps((current) => ({ ...current, [String(productId)]: value })), errors, lines }}
    >
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5.5">
      <div className="flex min-w-0 flex-col gap-5">
        {quantity}
        <form
          id={formId}
          onSubmit={submit}
          // Not a filter: LiveFilters must not turn this form into a GET navigation.
          data-no-live
          noValidate
          aria-labelledby={`${formId}-title`}
          className="co-card ls-editor"
        >
          <small>{text.detailsKicker}</small>
          <h2 id={`${formId}-title`}>{text.detailsTitle}</h2>
          {message && <FormAlert>{message}</FormAlert>}
          <div className="co-fields">
            <label className="ls-wide">
              <span>
                {text.brandName} <span className="text-danger">*</span>
              </span>
              <input
                name="brandName"
                value={brandName}
                onChange={(event) => setBrandName(event.target.value)}
                placeholder={text.brandNamePlaceholder}
                maxLength={packagingLimits.brandName}
                autoComplete="organization"
                aria-invalid={errors.brandName ? true : undefined}
              />
              {errors.brandName && <span className="ls-error">{errors.brandName}</span>}
            </label>
            <div className="ls-wide ls-logo-field">
              <label htmlFor={`${formId}-logo`}>
                <span>
                  {text.logo} <span className="text-danger">*</span>
                </span>
                <input
                  ref={input}
                  id={`${formId}-logo`}
                  type="file"
                  accept={brandLogoUpload.accept}
                  onChange={(event) => choose(event.target.files?.[0] ?? null)}
                />
              </label>
              <small>{file ? file.name : profile?.logo ? copy.packaging.logo.uploaded : text.logoHelp}</small>
              {logoSrc && (
                <div data-logo-preview>
                  {/* Plain <img>: a local preview or a private route serves it. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoSrc} alt="" />
                </div>
              )}
              {errors.logo && <span className="ls-error">{errors.logo}</span>}
            </div>
            <label className="ls-wide">
              <span>
                {text.marketedByName} <span className="text-danger">*</span>
              </span>
              <input
                name="marketedByName"
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                maxLength={packagingLimits.marketedByName}
                autoComplete="organization"
                aria-invalid={errors.marketedByName ? true : undefined}
              />
              {errors.marketedByName && <span className="ls-error">{errors.marketedByName}</span>}
            </label>
            <div className="ls-wide">
              <PinAddressFields
                names={{
                  pincode: "marketedByPin",
                  locality: "marketedByLocality",
                  city: "marketedByCity",
                  district: "marketedByDistrict",
                  state: "marketedByState",
                  address: "marketedByAddress",
                }}
                initial={place}
                errors={{ pincode: errors.marketedByPin, address: errors.marketedByAddress }}
                addressField={{ label: text.address, help: text.addressHelp, maxLength: packagingLimits.marketedByAddress }}
                required={["pincode"]}
                onValuesChange={setPlace}
              />
            </div>
            <label>
              <span>
                {text.phone} <span className="text-danger">*</span>
              </span>
              <input
                name="contactPhone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={packagingLimits.contactPhone}
                autoComplete="tel"
                aria-invalid={errors.contactPhone ? true : undefined}
              />
              {errors.contactPhone && <span className="ls-error">{errors.contactPhone}</span>}
            </label>
            <label className="ls-wide">
              <span>
                {text.email} <span className="text-danger">*</span>
              </span>
              <input
                name="contactEmail"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={120}
                autoComplete="email"
                aria-invalid={errors.contactEmail ? true : undefined}
              />
              {errors.contactEmail && <span className="ls-error">{errors.contactEmail}</span>}
            </label>
          </div>
        </form>
        <div>
          <Button type="submit" form={formId} size="lg" loading={pending} disabled={!complete || pending} arrow className="w-full">
            {pending ? text.saving : text.continue}
          </Button>
          {!complete && <p className="mt-2.5 text-center text-small text-muted">{text.hint}</p>}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-40">
        <LabelPreview
          brandName={brandName.trim() || null}
          tagline={null}
          marketedBy={brandName.trim() || null}
          logoSrc={logoSrc}
          product={preview}
          productCount={lines.length}
        />
        {summary}
      </div>
    </div>
    </MrpContext.Provider>
  );
}
