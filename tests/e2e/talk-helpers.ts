import { expect, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { e2eDb } from "./auth-helpers";

/** The "Create a post" modal. */
export const postDialog = (page: Page) =>
  page.getByRole("dialog", { name: copy.modal.title });

/** Opens the modal for one kind of post from the composer on /doctor-talk. */
export async function openComposer(
  page: Page,
  mode: "text" | "photo" | "video" | "poll" = "text",
) {
  const button = {
    text: copy.composer.prompt,
    photo: copy.composer.photo,
    video: copy.composer.addLink,
    poll: copy.poll.add,
  }[mode];
  await page.getByRole("button", { name: button }).click();
  const dialog = postDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Fills the fields every post has. */
export async function fillPost(
  page: Page,
  { title, body, topic }: { title: string; body: string; topic?: string },
) {
  const dialog = postDialog(page);
  await dialog.getByLabel(copy.modal.heading).fill(title);
  await dialog.getByLabel(copy.composer.prompt).fill(body);
  if (topic) await dialog.getByLabel(copy.v3.topic).selectOption({ label: topic });
}

/**
 * Publishes the modal's post, waits for it to show at the top of the feed
 * (no page change), and returns the new talk's id.
 */
export async function publish(page: Page, title: string): Promise<number> {
  await postDialog(page).getByRole("button", { name: copy.modal.publish }).click();
  await expect(postDialog(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/doctor-talk(\?.*)?$/);
  // .first(): phone and desktop runs can post the same title at once.
  await expect(page.getByRole("article", { name: title }).first()).toBeVisible();
  const thread = await e2eDb().thread.findFirstOrThrow({
    where: { title },
    orderBy: { id: "desc" },
    select: { id: true },
  });
  return thread.id;
}
