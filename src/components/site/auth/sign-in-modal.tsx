"use client";

import { Mail, Smartphone } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { ui } from "@/content/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signIn as copy } from "@/content/sign-in";
import type { SignUpUserType } from "@/server/content/user-types";
import { phoneSignInEnabled } from "@/lib/auth-methods";
import { EmailFlow, emailInputId } from "./email-flow";
import { PhoneFlow, phoneInputId, type SignedIn } from "./phone-flow";

export type SignInModalProps = {
  userTypes: readonly SignUpUserType[];
  devShowOtp: boolean;
  /** Which form the email flow opens on. */
  startMode?: "sign-in" | "register";
  onSignedIn: (result: SignedIn) => void;
  onCloseAutoFocus: (event: Event) => void;
};

// Inactive tabs stay mounted (forceMount) so switching between Mobile and
// Email keeps what was typed; they're hidden instead. While phone sign-in is
// hidden (phoneSignInEnabled, src/lib/auth-methods.ts) there are no tabs:
// only the email form.
const panelClasses = "data-[state=inactive]:hidden";

/**
 * The mockup's "My Profile" modal as the sign-in / register flow: a bottom
 * sheet on phones, a centred card from 560 px up. The flows' state resets
 * each time it opens, because Radix unmounts the content when closed.
 */
export function SignInModal({
  userTypes,
  devShowOtp,
  startMode,
  onSignedIn,
  onCloseAutoFocus,
}: SignInModalProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="sv8-overlay" />
      <Dialog.Content
        className="sv8-member sv8-radix"
        onOpenAutoFocus={(event) => {
          // Start in the first field rather than on the close button.
          const field = document.getElementById(
            phoneSignInEnabled ? phoneInputId : emailInputId,
          );
          if (field) {
            event.preventDefault();
            field.focus();
          }
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="sv8-member-inner">
          <Dialog.Close className="sv8-member-x" aria-label={ui.close}>
            ×
          </Dialog.Close>
          <p className="sv8-member-kicker">{copy.eyebrow}</p>
          <Dialog.Title asChild>
            <h2>{copy.title}</h2>
          </Dialog.Title>
          <Dialog.Description className="sv8-member-sub">
            {copy.description}
          </Dialog.Description>
          <div className="sv8-member-body">
      {phoneSignInEnabled ? (
        <Tabs defaultValue="mobile">
          <TabsList
            aria-label={copy.tabs.label}
            variant="pill"
            className="grid grid-cols-2"
          >
            <TabsTrigger
              value="mobile"
              className="inline-flex items-center justify-center gap-2"
            >
              <Smartphone aria-hidden className="size-4.5" />
              {copy.tabs.mobile}
            </TabsTrigger>
            <TabsTrigger
              value="email"
              className="inline-flex items-center justify-center gap-2"
            >
              <Mail aria-hidden className="size-4.5" />
              {copy.tabs.email}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="mobile" forceMount className={panelClasses}>
            <PhoneFlow
              userTypes={userTypes}
              devShowOtp={devShowOtp}
              onSignedIn={onSignedIn}
            />
          </TabsContent>
          <TabsContent value="email" forceMount className={panelClasses}>
            <EmailFlow
              userTypes={userTypes}
              devShowOtp={devShowOtp}
              startMode={startMode}
              onSignedIn={onSignedIn}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <EmailFlow
          userTypes={userTypes}
          devShowOtp={devShowOtp}
          startMode={startMode}
          onSignedIn={onSignedIn}
        />
      )}
          <p className="sv8-member-help">{copy.privacyNote}</p>
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
