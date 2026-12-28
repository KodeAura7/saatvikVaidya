import type { Metadata } from "next";
import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import { Notice, parseNotice } from "@/components/admin/notice";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AutoSubmit } from "@/components/admin/auto-submit";
import { Pagination } from "@/components/admin/pagination";
import { SortSelect } from "@/components/admin/sort-select";
import { UsersTable } from "@/components/admin/users-table";
import { Button, buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { admin as copy } from "@/content/admin";
import { listHref, nextSort, sortParam } from "@/lib/admin-sort";
import { cn } from "@/lib/cn";
import { indianStates } from "@/lib/india";
import { interestKeys } from "@/lib/interests";
import { interests as interestsCopy } from "@/content/interests";
import {
  USER_SORT_DEFAULT,
  listUserTypes,
  hasMemberFilters,
  listUsers,
  userFiltersSchema,
  userRoles,
  verificationStatuses,
} from "@/server/admin/users";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: copy.users.metaTitle };

const text = copy.users;

export default async function AdminUsersPage({
  searchParams,
}: PageProps<"/admin/users">) {
  const { user } = await requireAdmin("users");
  const params = await searchParams;
  const filters = userFiltersSchema.parse(params);
  const [list, types] = await Promise.all([
    listUsers(filters),
    listUserTypes(),
  ]);
  const filtered = Boolean(
    filters.q || filters.type || filters.status || filters.role || hasMemberFilters(filters),
  );
  const listParams = {
    q: filters.q,
    type: filters.type,
    status: filters.status,
    role: filters.role,
    roleKey: filters.roleKey,
    discipline: filters.discipline,
    state: filters.state,
    city: filters.city,
    qualification: filters.qualification,
    interest: filters.interest,
    purchase: filters.purchase,
    minSpend: filters.minSpend ? String(filters.minSpend) : undefined,
    promo: filters.promo,
    sort: sortParam(filters.sort, USER_SORT_DEFAULT),
  };
  const sortHref = (sort: typeof filters.sort) =>
    listHref("/admin/users", { ...listParams, sort: sortParam(sort, USER_SORT_DEFAULT) });

  return (
    <>
      <AdminPageHeader
        eyebrow={text.eyebrow}
        title={text.title}
        description={`${text.description} ${copy.common.count(list.total, "account", "accounts")}.`}
        action={
          <Link href="/admin/users/new" className={buttonClasses()}>
            <UserPlus aria-hidden className="size-4.5" />
            {text.add}
          </Link>
        }
      />
      <Notice notice={parseNotice(params.notice)} />

      <form
        method="get"
        role="search"
        aria-label={text.searchLabel}
        className="mt-6 grid gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1.2fr]"
      >
        <FilterField
          id="filter-q"
          label={text.searchLabel}
          className="sm:col-span-2 lg:col-span-1"
        >
          <span className="relative block">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted"
            />
            <input
              id="filter-q"
              type="search"
              name="q"
              defaultValue={filters.q ?? ""}
              placeholder={text.searchPlaceholder}
              maxLength={100}
              className={cn(inputClasses, "pl-10")}
            />
          </span>
        </FilterField>
        <FilterField id="filter-type" label={text.typeFilter}>
          <select
            id="filter-type"
            name="type"
            defaultValue={filters.type ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{copy.common.all}</option>
            {types.map((type) => (
              <option key={type.key} value={type.key}>
                {type.label}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField id="filter-status" label={text.statusFilter}>
          <select
            id="filter-status"
            name="status"
            defaultValue={filters.status ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{copy.common.all}</option>
            {verificationStatuses.map((status) => (
              <option key={status} value={status}>
                {text.status[status]}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField id="filter-role" label={text.roleFilter}>
          <select
            id="filter-role"
            name="role"
            defaultValue={filters.role ?? ""}
            className={cn(inputClasses, "cursor-pointer")}
          >
            <option value="">{copy.common.all}</option>
            {userRoles.map((role) => (
              <option key={role} value={role}>
                {text.roles[role]}
              </option>
            ))}
          </select>
        </FilterField>
        <SortSelect id="filter-sort" sort={filters.sort} options={text.sorts} />
        <details
          open={hasMemberFilters(filters)}
          className="rounded-lg border border-line p-3 sm:col-span-2 lg:col-span-5"
        >
          <summary className="cursor-pointer text-sm font-extrabold text-ink">{text.more.title}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <FilterField id="filter-rolekey" label={text.more.roleKey}>
              <select id="filter-rolekey" name="roleKey" defaultValue={filters.roleKey ?? ""} className={cn(inputClasses, "cursor-pointer")}>
                <option value="">{copy.common.all}</option>
                {Object.entries(text.more.roles).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField id="filter-discipline" label={text.more.discipline}>
              <select id="filter-discipline" name="discipline" defaultValue={filters.discipline ?? ""} className={cn(inputClasses, "cursor-pointer")}>
                <option value="">{copy.common.all}</option>
                {Object.entries(text.more.disciplines).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField id="filter-state" label={text.more.state}>
              <select id="filter-state" name="state" defaultValue={filters.state ?? ""} className={cn(inputClasses, "cursor-pointer")}>
                <option value="">{copy.common.all}</option>
                {indianStates.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField id="filter-city" label={text.more.city}>
              <input id="filter-city" name="city" defaultValue={filters.city ?? ""} maxLength={100} placeholder={text.more.cityPlaceholder} className={inputClasses} />
            </FilterField>
            <FilterField id="filter-qualification" label={text.more.qualification}>
              <input id="filter-qualification" name="qualification" defaultValue={filters.qualification ?? ""} maxLength={100} placeholder={text.more.qualificationPlaceholder} className={inputClasses} />
            </FilterField>
            <FilterField id="filter-interest" label={text.more.interest}>
              <select id="filter-interest" name="interest" defaultValue={filters.interest ?? ""} className={cn(inputClasses, "cursor-pointer")}>
                <option value="">{copy.common.all}</option>
                {interestKeys.map((key) => (
                  <option key={key} value={key}>
                    {interestsCopy.options[key]}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField id="filter-purchase" label={text.more.purchase}>
              <select id="filter-purchase" name="purchase" defaultValue={filters.purchase ?? ""} className={cn(inputClasses, "cursor-pointer")}>
                <option value="">{copy.common.all}</option>
                {(["ordered", "none"] as const).map((key) => (
                  <option key={key} value={key}>
                    {text.more.purchaseOptions[key]}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField id="filter-minspend" label={text.more.minSpend}>
              <input id="filter-minspend" name="minSpend" type="number" min={1} inputMode="numeric" defaultValue={filters.minSpend ?? ""} className={inputClasses} />
            </FilterField>
            <label className="flex min-h-11 items-center gap-2 text-sm font-bold text-ink sm:col-span-2">
              <input type="checkbox" name="promo" value="allowed" defaultChecked={filters.promo === "allowed"} className="size-4.5 accent-brand" />
              {text.more.promo}
            </label>
          </div>
        </details>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-5">
          <Button type="submit" variant="secondary" className="flex-1 lg:flex-none">
            {copy.common.filter}
          </Button>
          <a
            href={listHref("/admin/users/message-list", { ...listParams, sort: undefined })}
            className={buttonClasses({ variant: "secondary" })}
          >
            {text.more.exportList}
          </a>
          {filtered && (
            <Link
              href={listHref("/admin/users", { sort: listParams.sort })}
              className={buttonClasses({ variant: "link" })}
            >
              {copy.common.clearFilters}
            </Link>
          )}
        </div>
        <AutoSubmit />
      </form>

      {/* Always rendered, so a bulk action's message survives an empty list. */}
      <UsersTable
        rows={list.rows}
        currentUserId={user.id}
        emptyText={filtered ? copy.common.noResults : text.empty}
        sort={filters.sort}
        sortLinks={{
          name: sortHref(nextSort(filters.sort, "name")),
          joined: sortHref(nextSort(filters.sort, "joined", "desc")),
        }}
      />

      <Pagination
        basePath="/admin/users"
        params={listParams}
        page={list.page}
        pageCount={list.pageCount}
      />
    </>
  );
}

function FilterField({
  id,
  label,
  className,
  children,
}: {
  /** Id of the control, so the label names it (and not its value). */
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      <label htmlFor={id} className="mb-1.5 text-xs font-extrabold text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}
