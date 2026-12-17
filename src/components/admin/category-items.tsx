import Link from "next/link";
import { ActiveBadge } from "@/components/admin/badges";
import { buttonClasses } from "@/components/ui/button";
import { adminCategories as text } from "@/content/admin-site";
import { listCategoryItems } from "@/server/admin/category-list";

/** The products attached to one category (the product form it is in, or the practice area it belongs to). */
export async function CategoryItems({
  id,
  name,
}: {
  id: number;
  name: string;
}) {
  const data = await listCategoryItems(id);
  if (!data) return null;
  const { kind, total, items } = data;
  return (
    <section
      id="items"
      aria-labelledby="category-items-title"
      className="mt-8 max-w-4xl scroll-mt-20 rounded-lg border border-line bg-surface p-4 shadow-card"
    >
      <h2 id="category-items-title" className="text-lg font-bold text-ink">
        {text.items.title(name)}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {total === 0
          ? text.items.empty
          : kind === "FORM"
            ? text.items.countForm(total)
            : text.items.countArea(total)}
      </p>
      {items.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
            >
              <Link
                href={`/admin/catalogue/${item.id}/edit`}
                aria-label={text.items.open(item.name)}
                className="text-primary mr-auto font-bold underline-offset-2 hover:underline"
              >
                {item.name}
              </Link>
              <span className="text-sm text-muted">
                {text.items.lines[item.line]}
              </span>
              <ActiveBadge active={item.active} />
            </li>
          ))}
        </ul>
      )}
      {total > items.length && (
        <p className="mt-3 text-sm text-muted">
          {text.items.showing(items.length, total)}
        </p>
      )}
      {total > 0 && (
        <Link
          href={`/admin/catalogue?${kind === "FORM" ? "form" : "area"}=${id}`}
          className={
            buttonClasses({ variant: "secondary", size: "sm" }) + " mt-3"
          }
        >
          {text.items.viewAll}
        </Link>
      )}
    </section>
  );
}
