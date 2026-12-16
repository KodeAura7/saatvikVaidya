"use client";

import type { SelectHTMLAttributes } from "react";

/** A select that sends its GET form as soon as the choice changes. */
export function AutoSubmitSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(event) => event.currentTarget.form?.requestSubmit()} />;
}
