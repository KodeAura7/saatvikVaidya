import type { Metadata } from "next";
import { SubmitButton } from "@/components/admin/submit-button";
import { DataTable, EmptyRow, TBody, THead, Td, Th, Tr } from "@/components/admin/data-table";
import { NoticeToast } from "@/components/admin/notice-toast";
import { AdminPageHeader } from "@/components/admin/page-header";
import { FormAlert } from "@/components/site/auth/form-alert";
import { threads } from "@/content/threads";
import { requireAdmin } from "@/server/auth/session";
import { listTagGroups, listTagMisses, listTagsForAdmin } from "@/server/threads/tags";
import {
  addAliasAction,
  addTagAction,
  dismissMissAction,
  mergeTagAction,
  renameTagAction,
  toggleTagAction,
} from "./actions";

const copy = threads.tags.admin;

export const metadata: Metadata = { title: copy.metaTitle };

const inputClass = "min-h-11 w-full rounded-md border border-line bg-surface px-3 font-normal";

/** The tag library: add, rename, merge, turn off, and the searches that found no tag. */
export default async function TagsAdminPage({ searchParams }: PageProps<"/admin/content/tags">) {
  await requireAdmin("content");
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : "";
  const noticeKey = typeof query.notice === "string" ? query.notice : "";
  const error = typeof query.error === "string" ? query.error.slice(0, 300) : "";
  const toast = noticeKey in copy.notices ? copy.notices[noticeKey as keyof typeof copy.notices] : null;
  const [{ total, rows }, groups, misses] = await Promise.all([
    listTagsForAdmin(q),
    listTagGroups(),
    listTagMisses(),
  ]);

  return (
    <>
      <AdminPageHeader eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      {toast && <NoticeToast message={toast} />}
      {error && (
        <FormAlert tone="error" className="mt-6">
          {error}
        </FormAlert>
      )}

      <section aria-labelledby="add-tag" className="mt-6 rounded-lg border border-line bg-surface p-4">
        <h2 id="add-tag" className="text-h5 font-bold text-ink">
          {copy.addTitle}
        </h2>
        <form action={addTagAction} className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="grid gap-1 text-small font-bold">
            {copy.nameLabel}
            <input name="name" required minLength={2} maxLength={120} className={inputClass} />
          </label>
          <label className="grid gap-1 text-small font-bold">
            {copy.aliasesLabel}
            <input name="aliases" maxLength={500} className={inputClass} />
          </label>
          <fieldset className="grid gap-1 md:col-span-2">
            <legend className="text-small font-bold">{copy.groupsLabel}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {groups.map((group) => (
                <label key={group.id} className="inline-flex min-h-11 items-center gap-2 text-small">
                  <input type="checkbox" name="groupIds" value={group.id} />
                  {group.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <SubmitButton size="sm">{copy.addButton}</SubmitButton>
          </div>
        </form>
      </section>

      <form action="/admin/content/tags" className="mt-6 flex flex-wrap items-end gap-2" role="search">
        <label className="grid gap-1 text-small font-bold">
          {copy.searchLabel}
          <input type="search" name="q" defaultValue={q} maxLength={100} className={inputClass} />
        </label>
        <SubmitButton size="sm" variant="secondary">
          {copy.searchButton}
        </SubmitButton>
      </form>
      <p className="mt-2 text-small text-muted">{copy.showing(rows.length, total)}</p>

      <DataTable caption={copy.title} className="mt-3">
        <THead>
          <Th>{copy.columns.tag}</Th>
          <Th>{copy.columns.aliases}</Th>
          <Th>{copy.columns.groups}</Th>
          <Th>{copy.columns.posts}</Th>
          <Th>
            <span className="sr-only">{copy.columns.actions}</span>
          </Th>
        </THead>
        <TBody>
          {rows.length === 0 && <EmptyRow colSpan={5}>{copy.empty}</EmptyRow>}
          {rows.map((row) => (
            <Tr key={row.id}>
              <Td className="break-words md:max-w-64">
                <span className="font-bold text-ink">{row.name}</span>{" "}
                <span className="text-small text-muted">
                  {row.mergedInto ? copy.mergedInto(row.mergedInto) : row.active ? copy.active : copy.off}
                </span>
              </Td>
              <Td label={copy.columns.aliases} className="break-words md:max-w-64">
                {row.aliases.join(", ")}
              </Td>
              <Td label={copy.columns.groups} className="break-words md:max-w-64">
                {row.groups.join(", ")}
              </Td>
              <Td label={copy.columns.posts}>{row.postCount}</Td>
              <Td>
                {row.mergedInto === null && (
                  <div className="grid gap-2">
                    <form action={renameTagAction} className="flex gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input name="name" required maxLength={120} aria-label={copy.renameLabel(row.name)} placeholder={row.name} className={inputClass} />
                      <SubmitButton size="sm" variant="secondary" aria-label={`${copy.rename}: ${row.name}`}>
                        {copy.rename}
                      </SubmitButton>
                    </form>
                    <form action={addAliasAction} className="flex gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input name="alias" required maxLength={160} aria-label={copy.aliasLabel(row.name)} className={inputClass} />
                      <SubmitButton size="sm" variant="secondary" aria-label={`${copy.aliasButton}: ${row.name}`}>
                        {copy.aliasButton}
                      </SubmitButton>
                    </form>
                    <form action={mergeTagAction} className="flex gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input name="target" required maxLength={120} aria-label={copy.mergeLabel(row.name)} placeholder={copy.mergeChoose} className={inputClass} />
                      <SubmitButton size="sm" variant="secondary" aria-label={`${copy.mergeButton}: ${row.name}`}>
                        {copy.mergeButton}
                      </SubmitButton>
                    </form>
                    <form action={toggleTagAction}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="active" value={row.active ? "false" : "true"} />
                      <SubmitButton size="sm" variant="secondary" aria-label={`${row.active ? copy.deactivate : copy.activate}: ${row.name}`}>
                        {row.active ? copy.deactivate : copy.activate}
                      </SubmitButton>
                    </form>
                  </div>
                )}
              </Td>
            </Tr>
          ))}
        </TBody>
      </DataTable>

      <section aria-labelledby="tag-misses" className="mt-8">
        <h2 id="tag-misses" className="text-h5 font-bold text-ink">
          {copy.missesTitle}
        </h2>
        <p className="mt-1 text-small text-muted">{copy.missesText}</p>
        {misses.length === 0 ? (
          <p className="mt-3 text-small">{copy.missesEmpty}</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {misses.map((miss) => (
              <li key={miss.term} className="flex flex-wrap items-center gap-3">
                <span className="font-bold text-ink">{miss.term}</span>
                <span className="text-small text-muted">{copy.missCount(miss.count)}</span>
                <form action={dismissMissAction}>
                  <input type="hidden" name="term" value={miss.term} />
                  <SubmitButton size="sm" variant="secondary" aria-label={`${copy.dismiss}: ${miss.term}`}>
                    {copy.dismiss}
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
