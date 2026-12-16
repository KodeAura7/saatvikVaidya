"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * A submit button that shows a spinner and refuses clicks while its form is
 * being sent, so a slow save can't be sent twice. Works in any form whose
 * `action` is a function (server actions included), also in server pages.
 */
export function SubmitButton(props: Omit<ButtonProps, "loading">) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" loading={pending} />;
}
