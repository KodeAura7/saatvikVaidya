import { NoticeToast } from "@/components/admin/notice-toast";
import { admin as copy } from "@/content/admin";

export const noticeKeys = ["created", "saved", "deleted", "inUse"] as const;
export type NoticeKey = (typeof noticeKeys)[number];

/** The `?notice=` a form sets when it redirects back to a list. */
export function parseNotice(value: unknown): NoticeKey | null {
  const text = Array.isArray(value) ? value[0] : value;
  return noticeKeys.find((key) => key === text) ?? null;
}

/** "Created." / "Changes saved." / "Deleted." after a redirect, as a toast. */
export function Notice({ notice }: { notice: NoticeKey | null }) {
  if (!notice) return null;
  return <NoticeToast message={copy.common.notices[notice]} />;
}
