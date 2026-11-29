"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/ui/otp-input";
import { signIn as copy } from "@/content/sign-in";
import { verifyEmailCode, type AuthResult } from "@/lib/auth-client";
import { DevOtpBanner } from "./dev-otp-banner";
import { FormAlert } from "./form-alert";
import { useCountdown } from "./use-countdown";

/** Seconds before "Resend code" can be used. */
const RESEND_AFTER_SECONDS = 30;

export type VerifyEmailStepProps = {
  email: string;
  devShowOtp: boolean;
  /** Asks for a new code (signs in again with the same password). */
  onResend: () => Promise<AuthResult<unknown>>;
  onVerified: (name: string) => void;
  /** Back to the form, to fix the email. */
  onBack: () => void;
};

/**
 * After "Create account", or a sign-in to an account whose email isn't
 * confirmed yet: the 6-digit code from the email confirms it and signs in.
 */
export function VerifyEmailStep({
  email,
  devShowOtp,
  onResend,
  onVerified,
  onBack,
}: VerifyEmailStepProps) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);
  const [codeError, setCodeError] = useState<string>();
  const [resendError, setResendError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [resendLeft, startResendTimer] = useCountdown();
  const formRef = useRef<HTMLFormElement>(null);

  const focusOtp = () =>
    formRef.current?.querySelector<HTMLInputElement>("input")?.focus();

  useEffect(() => {
    startResendTimer(RESEND_AFTER_SECONDS);
    focusOtp();
    // Once, when the step opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = async (otp: string) => {
    setBusy("verify");
    setCodeError(undefined);
    const result = await verifyEmailCode(email, otp);
    setBusy(null);
    if (result.ok) {
      onVerified(result.data.user.name);
      return;
    }
    setCode("");
    setNotice(undefined);
    setCodeError(result.error.message);
    focusOtp();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (code.length !== 6) {
      setCodeError(copy.otp.incomplete);
      focusOtp();
      return;
    }
    void verify(code);
  };

  const resend = async () => {
    if (busy || resendLeft > 0) return;
    setBusy("resend");
    setResendError(undefined);
    setNotice(undefined);
    const result = await onResend();
    setBusy(null);
    // A new code means sign-in said "not verified" again.
    if (!result.ok && result.error.code !== "EMAIL_NOT_VERIFIED") {
      setResendError(result.error.message);
      return;
    }
    setCode("");
    setCodeError(undefined);
    setNotice(copy.otp.resent);
    startResendTimer(RESEND_AFTER_SECONDS);
    focusOtp();
  };

  return (
    <div className="flex flex-col">
      <h3 className="text-lg font-extrabold text-ink">
        {copy.verifyEmail.heading}
      </h3>
      <p className="mt-1 text-sm text-muted">{copy.verifyEmail.sentTo(email)}</p>
      {devShowOtp && (
        <div className="mt-4">
          <DevOtpBanner channel="email" to={email} />
        </div>
      )}
      <form
        ref={formRef}
        noValidate
        onSubmit={submit}
        className="mt-4 flex flex-col"
      >
        <OtpInput
          label={copy.otp.label}
          value={code}
          onValueChange={(next) => {
            setCode(next);
            setCodeError(undefined);
          }}
          onComplete={(full) => {
            if (busy) return;
            void verify(full);
          }}
          error={codeError}
        />
        {notice && (
          <FormAlert tone="success" className="mt-3">
            {notice}
          </FormAlert>
        )}
        {resendError && <FormAlert className="mt-3">{resendError}</FormAlert>}
        <Button
          type="submit"
          arrow
          loading={busy === "verify"}
          className="mt-4 w-full"
        >
          {copy.otp.submit}
        </Button>
        <Button
          type="button"
          variant="link"
          className="mt-2 self-center"
          disabled={resendLeft > 0 || busy !== null}
          loading={busy === "resend"}
          onClick={resend}
        >
          {resendLeft > 0 ? copy.otp.resendIn(resendLeft) : copy.otp.resend}
        </Button>
        <Button
          type="button"
          variant="link"
          className="self-center"
          onClick={onBack}
        >
          {copy.verifyEmail.changeEmail}
        </Button>
      </form>
    </div>
  );
}
