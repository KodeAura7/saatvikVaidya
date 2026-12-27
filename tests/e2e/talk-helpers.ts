import { expect, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { e2eDb } from "./auth-helpers";

/** The composer dialog ("Share Knowledge or Ask a Question"). */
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
  // The heading box is the poll question in a poll, so it is found by name.
  await dialog.locator('input[name="title"]').fill(title);
  await dialog.getByLabel(copy.composer.prompt).fill(body);
  // The topic is required and never preselected.
  await dialog.getByLabel(copy.v3.topic).selectOption({ label: topic ?? "Clinical Discussion" });
}

/**
 * Previews and posts the dialog's post, reads the "Published" result, closes
 * the dialog, waits for the post to show at the top of the feed (no page
 * change), and returns the new talk's id.
 */
export async function publish(page: Page, title: string): Promise<number> {
  const dialog = postDialog(page);
  await dialog.getByRole("button", { name: copy.modal.preview, exact: true }).click();
  await dialog.getByRole("button", { name: copy.modal.post, exact: true }).click();
  await expect(dialog.getByRole("heading", { name: copy.modal.published })).toBeVisible();
  await dialog.getByRole("button", { name: copy.modal.done, exact: true }).click();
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
