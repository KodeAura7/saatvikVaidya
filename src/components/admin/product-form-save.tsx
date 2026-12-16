"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PRODUCT_FORM_ID, PRODUCT_FORM_PENDING_EVENT } from "./product-form";

/** The product edit page's Save button (in the tab bar): a spinner while saving, so it can't be sent twice. */
export function ProductFormSave({ label }: { label: string }) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const onPending = (event: Event) => setPending((event as CustomEvent<boolean>).detail);
    window.addEventListener(PRODUCT_FORM_PENDING_EVENT, onPending);
    return () => window.removeEventListener(PRODUCT_FORM_PENDING_EVENT, onPending);
  }, []);
  return (
    <Button type="submit" form={PRODUCT_FORM_ID} size="sm" loading={pending} className="md:min-h-9">
      {label}
    </Button>
  );
}
