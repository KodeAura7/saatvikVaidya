"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { courseBuilder } from "@/content/course-builder";
import { idleForm, type FormState } from "@/server/admin/form";

const t = courseBuilder.transfer;

export function CourseImportForm({ action }: { action: (state: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, idleForm);
  return (
    <form action={formAction} className="mt-6 flex max-w-xl flex-col gap-4">
      {state.status === "error" && <FormAlert tone="error">{state.message}</FormAlert>}
      {state.status === "success" && <FormAlert tone="success">{state.message}</FormAlert>}
      <label className="flex flex-col gap-1.5 text-xs font-extrabold text-ink">
        {t.file}
        <input
          type="file"
          name="file"
          accept="application/json,.json"
          required
          className="min-h-11 rounded-md border border-line bg-surface p-2 text-sm font-normal"
        />
      </label>
      <p className="text-small text-muted">{t.note}</p>
      <Button type="submit" loading={pending} className="w-fit">
        {t.submit}
      </Button>
    </form>
  );
}
