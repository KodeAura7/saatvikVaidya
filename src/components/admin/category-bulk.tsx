"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import {
  bulkCategoryVisibilityAction,
  bulkDeleteCategoriesAction,
  type CategoryBulkState,
} from "@/app/admin/content/category-bulk-actions";
import { dangerButtonClasses } from "@/components/admin/confirm-delete";
import { SelectAllCheck, useSelection } from "@/components/admin/product-bulk";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalContent, ModalTrigger } from "@/components/ui/modal";
import { adminCategories } from "@/content/admin-site";

const copy = adminCategories.bulk;

/** The bar above the categories table: appears once rows are ticked. */
export function CategoryBulkBar() {
  const { selected, clear } = useSelection();
  const [result, setResult] = useState<CategoryBulkState | null>(null);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const ids = [...selected];
  const count = ids.length;

  const run = (action: (formData: FormData) => Promise<CategoryBulkState>) => {
    const formData = new FormData();
    for (const id of ids) formData.append("ids", String(id));
    startTransition(async () => {
      const state = await action(formData);
      setResult(state);
      if (state.ok) clear();
      setOpen(false);
    });
  };

  return (
    <div className="mt-3 flex flex-col gap-3">
      <SelectAllCheck phone label={copy.selectAll} />
      {count > 0 && (
        <div
          role="toolbar"
          aria-label={copy.selected(count)}
          className="sticky top-16 z-50 flex flex-wrap items-center gap-3 rounded-xl border border-brand bg-surface p-3 shadow-card max-sm:flex-col max-sm:items-stretch"
        >
          <p role="status" className="font-bold text-ink sm:mr-auto">
            {copy.selected(count)}
          </p>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            icon={<Eye aria-hidden className="size-4" />}
            onClick={() => run(bulkCategoryVisibilityAction.bind(null, true))}
          >
            {copy.show}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            icon={<EyeOff aria-hidden className="size-4" />}
            onClick={() => run(bulkCategoryVisibilityAction.bind(null, false))}
          >
            {copy.hide}
          </Button>
          <Modal open={open} onOpenChange={setOpen}>
            <ModalTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                icon={<Trash2 aria-hidden className="size-4" />}
                className={dangerButtonClasses}
              >
                {copy.delete}
              </Button>
            </ModalTrigger>
            <ModalContent
              title={copy.deleteDialog.title(count)}
              description={copy.deleteDialog.body}
            >
              <div className="flex flex-wrap gap-3 max-sm:*:w-full">
                <Button
                  type="button"
                  variant="secondary"
                  loading={pending}
                  className={dangerButtonClasses}
                  onClick={() => run(bulkDeleteCategoriesAction)}
                >
                  {copy.deleteDialog.confirm}
                </Button>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  {copy.deleteDialog.cancel}
                </Button>
              </div>
            </ModalContent>
          </Modal>
          <Button type="button" variant="link" onClick={clear}>
            {copy.clear}
          </Button>
        </div>
      )}
      {result && (
        <FormAlert tone={result.ok ? "success" : "error"}>{result.message}</FormAlert>
      )}
    </div>
  );
}
