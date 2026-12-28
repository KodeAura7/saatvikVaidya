import Link from "next/link";
import {
  createCollectionAction,
  deleteCollectionAction,
  moveSaveAction,
  renameCollectionAction,
} from "@/app/(site)/doctor-talk/actions";
import { threads as copy } from "@/content/threads";
import { collectionLimits, talkFeedHref, type TalkFeedState } from "@/lib/talk-feed";
import type { CollectionOverview } from "@/server/threads/collections";

/**
 * The Saved tab's collections: "All saved", "Not in a collection" and each
 * named collection as links, plus a form to make one and (for the one being
 * viewed) rename or delete it. Plain forms, so it works without JavaScript.
 */
export function SavedCollectionsBar({
  state,
  overview,
  error,
}: {
  state: TalkFeedState;
  overview: CollectionOverview;
  error: string | null;
}) {
  const c = copy.collections;
  const viewing = typeof state.collection === "number" ? state.collection : null;
  const current = overview.collections.find((collection) => collection.id === viewing) ?? null;
  const link = (collection: TalkFeedState["collection"], label: string, count: number) => (
    <Link
      key={String(collection)}
      href={talkFeedHref({ ...state, collection })}
      className="ds-chip"
      aria-current={state.collection === collection ? "page" : undefined}
    >
      {label} <span className="tf-note">({c.count(count)})</span>
    </Link>
  );
  const errorText = error && error in c.errors ? c.errors[error as keyof typeof c.errors] : null;
  return (
    <section className="tf-collections ds-panel" aria-label={c.heading}>
      <h2>{c.heading}</h2>
      <div className="ds-frow" role="group" aria-label={c.heading}>
        {link(null, c.all, overview.total)}
        {link("none", c.unfiled, overview.unfiled)}
        {overview.collections.map((collection) => link(collection.id, collection.name, collection.count))}
      </div>
      {errorText && (
        <p role="alert" className="tf-error">
          {errorText}
        </p>
      )}
      {current && (
        <div className="grid gap-2">
          <form action={renameCollectionAction}>
            <input type="hidden" name="collectionId" value={current.id} />
            <label className="sr-only" htmlFor="rename-collection">
              {c.renameAction(current.name)}
            </label>
            <input
              id="rename-collection"
              type="text"
              name="name"
              defaultValue={current.name}
              maxLength={collectionLimits.name}
              required
            />
            <button type="submit" className="tf-small">
              {c.save}
            </button>
          </form>
          <form action={deleteCollectionAction}>
            <input type="hidden" name="collectionId" value={current.id} />
            <button type="submit" className="tf-small tf-danger" aria-label={c.deleteAction(current.name)}>
              {c.delete}
            </button>
            <span className="tf-note">{c.deleteNote}</span>
          </form>
        </div>
      )}
      <form action={createCollectionAction}>
        <label className="sr-only" htmlFor="new-collection">
          {c.nameLabel}
        </label>
        <input
          id="new-collection"
          type="text"
          name="name"
          placeholder={c.namePlaceholder}
          maxLength={collectionLimits.name}
          required
        />
        <button type="submit" className="tf-small">
          {c.create}
        </button>
      </form>
    </section>
  );
}

/** Under a saved post: file it in one of the member's collections. */
export function MoveToCollection({
  threadId,
  collectionId,
  collections,
  back,
}: {
  threadId: number;
  collectionId: number | null;
  collections: { id: number; name: string }[];
  back: string;
}) {
  const c = copy.collections;
  const id = `move-${threadId}`;
  return (
    <form action={moveSaveAction} className="tf-sub" style={{ paddingBottom: 0, paddingTop: "0.6rem" }}>
      <input type="hidden" name="threadId" value={threadId} />
      <input type="hidden" name="back" value={back} />
      <label htmlFor={id} className="tf-note">
        {c.moveLabel}
      </label>
      <select id={id} name="collectionId" defaultValue={collectionId ?? ""} className="tf-select">
        <option value="">{c.moveNone}</option>
        {collections.map((collection) => (
          <option key={collection.id} value={collection.id}>
            {collection.name}
          </option>
        ))}
      </select>
      <button type="submit" className="tf-small">
        {c.move}
      </button>
    </form>
  );
}
