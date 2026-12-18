"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import { inlineUpdateAction } from "@/app/admin/catalogue/inline-actions";
import { inlineUpdateCategoriesAction } from "@/app/admin/content/category-bulk-actions";
import { FormAlert } from "@/components/site/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalContent } from "@/components/ui/modal";
import { adminCategories as categoryCopy } from "@/content/admin-site";
import { productInline as copy } from "@/content/product-inline";
import { cn } from "@/lib/cn";

type Line = "top" | "brand";
type Draft = {
  formId?: number;
  category?: string;
  areaIds?: number[];
  name?: string;
  key?: string;
  kind?: "FORM" | "PRACTICE_AREA";
  active?: boolean;
  sortOrder?: number;
  showInTopBrands?: boolean;
  showInBuildBrand?: boolean;
};
type SaveResult = { ok: boolean; message: string; saved: number[] };
type Strings = {
  barStatus: (n: number) => string;
  leaveBody: (n: number) => string;
  genericError: string;
};
const productStrings: Strings = {
  barStatus: copy.barStatus,
  leaveBody: copy.leave.body,
  genericError: copy.errors.generic,
};

type Edit = {
  drafts: Record<number, Draft>;
  /** Records a cell's value; a value equal to the saved one clears the draft. */
  setField: <K extends keyof Draft>(
    id: number,
    field: K,
    value: Draft[K],
    original: Draft[K],
  ) => void;
};

const EditContext = createContext<Edit | null>(null);

function useEdit() {
  const value = useContext(EditContext);
  if (!value) throw new Error("Inline edit used outside InlineEditProvider");
  return value;
}

const sameList = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

/**
 * Where a click would take the admin to another menu section, if it is an
 * ordinary same-site link in the side menu. Links inside the section (a
 * product's edit page, a filter) and links outside the menu are left alone:
 * the edits are kept, and come back when the list does.
 */
function leavingHref(event: MouseEvent, stayPrefix: string): string | null {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return null;
  const anchor =
    event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.target && anchor.target !== "_self") return null;
  if (anchor.hasAttribute("download") || anchor.dataset.keepEdits !== undefined)
    return null;
  if (!anchor.closest("[data-admin-nav]")) return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  if (url.pathname === stayPrefix || url.pathname.startsWith(`${stayPrefix}/`))
    return null;
  if (
    url.pathname === window.location.pathname &&
    url.search === window.location.search
  )
    return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Holds the unsaved edits of the catalogue table. When something changed, a
 * bar with Save and Cancel appears above the table. Filters, search, paging
 * and opening a product keep the edits (they are remembered in this tab and
 * come back with the list); only moving to another menu section, or closing
 * the tab, asks to save or cancel first.
 */
export function InlineEditProvider({
  line,
  children,
}: {
  line: Line;
  children: ReactNode;
}) {
  return (
    <InlineEditCore
      onSave={(rows) => inlineUpdateAction(line, rows)}
      strings={productStrings}
      storageKey={`admin.inlineDrafts.${line}`}
      stayPrefix="/admin/catalogue"
    >
      {children}
    </InlineEditCore>
  );
}

const categoryStrings: Strings = {
  barStatus: categoryCopy.inline.barStatus,
  leaveBody: categoryCopy.inline.leaveBody,
  genericError: copy.errors.generic,
};

/** The same unsaved-edits bar for the categories table. */
export function CategoryInlineEditProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <InlineEditCore
      onSave={inlineUpdateCategoriesAction}
      strings={categoryStrings}
      storageKey="admin.inlineDrafts.categories"
      stayPrefix="/admin/content"
    >
      {children}
    </InlineEditCore>
  );
}

function InlineEditCore({
  onSave,
  strings,
  storageKey,
  stayPrefix,
  children,
}: {
  onSave: (rows: Array<{ id: number } & Draft>) => Promise<SaveResult>;
  strings: Strings;
  storageKey: string;
  stayPrefix: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [leaving, setLeaving] = useState<null | (() => void)>(null);

  const [restored, setRestored] = useState(false);

  // Edits are kept in this tab's session storage: they survive filters, a
  // product's edit page and a reload, and are gone once saved or cancelled.
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(
        window.sessionStorage.getItem(storageKey) ?? "null",
      );
      if (saved && typeof saved === "object" && !Array.isArray(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restores the saved edits once, after mount
        setDrafts((current) => ({ ...(saved as Record<number, Draft>), ...current }));
      }
    } catch {
      /* unreadable: start clean */
    }
    setRestored(true);
  }, [storageKey]);
  useEffect(() => {
    if (!restored) return;
    try {
      if (Object.keys(drafts).length === 0)
        window.sessionStorage.removeItem(storageKey);
      else window.sessionStorage.setItem(storageKey, JSON.stringify(drafts));
    } catch {
      /* storage full or blocked: edits stay in memory */
    }
  }, [drafts, restored, storageKey]);

  const dirtyIds = Object.keys(drafts).map(Number);
  const dirty = dirtyIds.length;

  const setField = useCallback<Edit["setField"]>(
    (id, field, value, original) => {
      setNotice(null);
      setDrafts((current) => {
        const draft = { ...current[id] };
        const same =
          Array.isArray(value) && Array.isArray(original)
            ? sameList(value as number[], original as number[])
            : value === original;
        if (same) delete draft[field];
        else draft[field] = value;
        const next = { ...current };
        if (Object.keys(draft).length === 0) delete next[id];
        else next[id] = draft;
        return next;
      });
    },
    [],
  );

  /** Saves every edit; resolves true when all were saved. */
  const save = useCallback(async (): Promise<boolean> => {
    const current = drafts;
    setError(null);
    const rows = Object.entries(current).map(([id, draft]) => ({
      id: Number(id),
      ...draft,
    }));
    if (rows.length === 0) return true;
    try {
      const result = await onSave(rows);
      startTransition(() => {
        router.refresh();
        setDrafts((current) => {
          const next = { ...current };
          for (const id of result.saved) delete next[id];
          return next;
        });
      });
      if (result.ok) setNotice(result.message);
      else setError(result.message);
      return result.ok;
    } catch {
      setError(strings.genericError);
      return false;
    }
  }, [drafts, onSave, strings, router]);

  const cancel = useCallback(() => {
    setDrafts({});
    setError(null);
  }, []);

  // Side-menu links to another section, and closing or reloading the tab.
  useEffect(() => {
    if (dirty === 0) return;
    const onClick = (event: MouseEvent) => {
      const href = leavingHref(event, stayPrefix);
      if (!href) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaving(() => () => router.push(href));
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [dirty, router, stayPrefix]);

  const value = useMemo<Edit>(() => ({ drafts, setField }), [drafts, setField]);
  const busy = pending;

  return (
    <EditContext.Provider value={value}>
      {(dirty > 0 || error || notice) && (
        <div
          role="region"
          aria-label={strings.barStatus(dirty)}
          className="sticky top-2 z-30 mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-brand bg-brand-soft px-3 py-2 shadow-raised"
        >
          {dirty > 0 ? (
            <>
              <p className="mr-auto text-sm font-bold text-brand" role="status">
                {strings.barStatus(dirty)}
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={cancel}
                disabled={busy}
              >
                {copy.cancel}
              </Button>
              <Button size="sm" loading={busy} onClick={() => void save()}>
                {copy.save}
              </Button>
            </>
          ) : null}
          {error && (
            <div className="w-full">
              <FormAlert tone="error">{error}</FormAlert>
            </div>
          )}
          {dirty === 0 && notice && (
            <p className="text-sm font-bold text-brand" role="status">
              {notice}
            </p>
          )}
        </div>
      )}
      {children}
      <Modal
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
      >
        <ModalContent
          title={copy.leave.title}
          description={strings.leaveBody(dirty)}
        >
          <div className="flex flex-col gap-3">
            <Button
              loading={busy}
              onClick={async () => {
                const proceed = leaving;
                if (await save()) {
                  setLeaving(null);
                  proceed?.();
                } else setLeaving(null);
              }}
            >
              {copy.leave.save}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const proceed = leaving;
                cancel();
                setLeaving(null);
                // Let the guard clear before moving on.
                setTimeout(() => proceed?.(), 0);
              }}
            >
              {copy.leave.discard}
            </Button>
            <Button variant="link" onClick={() => setLeaving(null)}>
              {copy.leave.stay}
            </Button>
          </div>
        </ModalContent>
      </Modal>
    </EditContext.Provider>
  );
}

const editedClass = "border-brand bg-brand-soft";
const controlClass =
  "h-9 w-full rounded-md md:w-28 border bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand";

type Option = { value: string; label: string };

/** A select that edits one product's form or category in the table. */
export function InlineSelect({
  productId,
  name,
  field,
  fieldLabel,
  original,
  options,
}: {
  productId: number;
  name: string;
  field: "formId" | "category";
  fieldLabel: string;
  original: string;
  options: Option[];
}) {
  const { drafts, setField } = useEdit();
  const draft = drafts[productId]?.[field];
  const current = draft === undefined ? original : String(draft);
  return (
    <select
      aria-label={copy.editLabel(fieldLabel, name)}
      value={current}
      onChange={(event) => {
        const value = event.target.value;
        if (field === "formId")
          setField(productId, "formId", Number(value), Number(original));
        else setField(productId, "category", value, original);
      }}
      className={cn(
        controlClass,
        draft === undefined ? "border-line" : editedClass,
      )}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** A multi-select that edits one product's practice areas in the table. */
export function InlineAreas({
  productId,
  name,
  fieldLabel,
  original,
  options,
}: {
  productId: number;
  name: string;
  fieldLabel: string;
  original: number[];
  options: Option[];
}) {
  const { drafts, setField } = useEdit();
  const draft = drafts[productId]?.areaIds;
  const current = draft ?? original;
  const labels = options
    .filter((o) => current.includes(Number(o.value)))
    .map((o) => o.label);
  const summary =
    labels.length === 0
      ? copy.noAreas
      : labels.length <= 2
        ? labels.join(", ")
        : copy.areasSelected(labels.length);
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`${copy.editLabel(fieldLabel, name)}: ${summary}`}
        className={cn(
          controlClass,
          "inline-flex items-center justify-between gap-2 text-left",
          draft === undefined ? "border-line" : editedClass,
        )}
      >
        <span className="truncate">{summary}</span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={4}
          className="z-300 max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] min-w-56 overflow-y-auto rounded-lg border border-line bg-surface p-1.5 shadow-raised"
        >
          {options.map((option) => {
            const id = Number(option.value);
            const checked = current.includes(id);
            return (
              <Menu.CheckboxItem
                key={option.value}
                checked={checked}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={(on) =>
                  setField(
                    productId,
                    "areaIds",
                    on ? [...current, id] : current.filter((x) => x !== id),
                    original,
                  )
                }
                className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm text-ink outline-none data-[highlighted]:bg-brand-soft"
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-4.5 items-center justify-center rounded border",
                    checked
                      ? "border-brand bg-brand text-white"
                      : "border-line",
                  )}
                >
                  {checked && <Check className="size-3.5" />}
                </span>
                {option.label}
              </Menu.CheckboxItem>
            );
          })}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

type CategoryField =
  | "name"
  | "key"
  | "sortOrder"
  | "active"
  | "showInTopBrands"
  | "showInBuildBrand";

/** A text or whole-number box that edits one category's name, key or display order in the table. */
export function InlineCategoryText({
  id,
  rowName,
  field,
  fieldLabel,
  original,
  maxLength,
  numeric,
  mono,
}: {
  id: number;
  rowName: string;
  field: "name" | "key" | "sortOrder";
  fieldLabel: string;
  original: string | number;
  maxLength?: number;
  numeric?: boolean;
  mono?: boolean;
}) {
  const { drafts, setField } = useEdit();
  const draft = drafts[id]?.[field];
  // What is being typed stays as typed (even half-finished, like "-") until the box loses focus.
  const [typed, setTyped] = useState<string | null>(null);
  const current =
    typed ?? (draft === undefined ? String(original) : String(draft));
  return (
    <input
      type={numeric ? "number" : "text"}
      inputMode={numeric ? "numeric" : undefined}
      data-no-spin={numeric ? "" : undefined}
      step={numeric ? 1 : undefined}
      maxLength={maxLength}
      autoCapitalize={field === "key" ? "none" : undefined}
      autoComplete="off"
      spellCheck={false}
      aria-label={`${fieldLabel} for ${rowName}`}
      value={current}
      onBlur={() => setTyped(null)}
      onChange={(event) => {
        const raw = event.target.value;
        setTyped(raw);
        if (field === "sortOrder") {
          const n = Number(raw);
          // An empty or half-typed number leaves the last valid value alone.
          if (raw.trim() === "" || !Number.isInteger(n)) return;
          setField(id, "sortOrder", n, Number(original));
        } else if (field === "name") {
          if (raw.trim() === "") return; // a name can't be blank
          setField(id, "name", raw.trim(), String(original));
        } else {
          const key = raw.trim().toLowerCase();
          // Only a valid key (lowercase words joined by dashes) becomes a change.
          if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key) || key.length > 64) return;
          setField(id, "key", key, String(original));
        }
      }}
      className={cn(
        controlClass,
        "md:w-full md:min-w-40",
        numeric && "md:w-20 md:min-w-0",
        mono && "font-mono",
        draft === undefined ? "border-line" : editedClass,
      )}
    />
  );
}

/** A select that edits one category's Active/Hidden or Yes/No cell in the table. */
export function InlineCategoryFlag({
  id,
  rowName,
  field,
  fieldLabel,
  original,
  onLabel,
  offLabel,
}: {
  id: number;
  rowName: string;
  field: Extract<
    CategoryField,
    "active" | "showInTopBrands" | "showInBuildBrand"
  >;
  fieldLabel: string;
  original: boolean;
  onLabel: string;
  offLabel: string;
}) {
  const { drafts, setField } = useEdit();
  const draft = drafts[id]?.[field];
  const current = draft === undefined ? original : draft;
  return (
    <select
      aria-label={`${fieldLabel} for ${rowName}`}
      value={current ? "1" : "0"}
      onChange={(event) =>
        setField(id, field, event.target.value === "1", original)
      }
      className={cn(
        controlClass,
        draft === undefined ? "border-line" : editedClass,
      )}
    >
      <option value="1">{onLabel}</option>
      <option value="0">{offLabel}</option>
    </select>
  );
}

/** A select that edits one category's type (product form or practice area) in the table. */
export function InlineCategoryKind({
  id,
  rowName,
  fieldLabel,
  original,
  options,
}: {
  id: number;
  rowName: string;
  fieldLabel: string;
  original: "FORM" | "PRACTICE_AREA";
  options: { value: "FORM" | "PRACTICE_AREA"; label: string }[];
}) {
  const { drafts, setField } = useEdit();
  const draft = drafts[id]?.kind;
  return (
    <select
      aria-label={`${fieldLabel} for ${rowName}`}
      value={draft ?? original}
      onChange={(event) =>
        setField(
          id,
          "kind",
          event.target.value as "FORM" | "PRACTICE_AREA",
          original,
        )
      }
      className={cn(
        controlClass,
        "md:w-40",
        draft === undefined ? "border-line" : editedClass,
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
