import { test, expect, type Browser, type Page } from "@playwright/test";
import { threads as copy } from "../../src/content/threads";
import { e2eDb, signInAs, useFreshIp } from "./auth-helpers";
import { axeViolations, collectErrors, horizontalOverflow } from "./helpers";
import { fillPost, openComposer, postDialog, publish } from "./talk-helpers";

// Dr. Talk safety and media (B10, B11, B12): the post menu (Report, Hide,
// Not interested, Mute, Block) with the "Blocked and muted" list under
// /account, restricted clinical cases that only verified professionals can
// open (page, search and image files), and photos or a video on comments and
// posts. Phone and desktop; screenshots of the menus go to /tmp/e2e-shots.

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
// A tiny file with an MP4 signature: the server reads the type from these bytes.
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom"), Buffer.alloc(2048, 7)]);

const stamp = () => `${Date.now()}-${Math.floor(Math.random() * 1000)}`;

async function doctorPage(page: Page, baseURL: string, name: string) {
  return signInAs(page, baseURL, { role: "user", userType: "doctor", verificationStatus: "approved", name });
}

/** A second signed-in member in their own browser context (so two members are signed in at once). */
async function otherMember(
  browser: Browser,
  baseURL: string,
  options: { userType: string; verificationStatus: "approved" | "pending" | "none"; name: string },
) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  const user = await signInAs(page, baseURL, { role: "user", ...options });
  return { context, page, user };
}

async function makeTalk(authorId: string, title: string, extra: Record<string, unknown> = {}) {
  return e2eDb().thread.create({
    data: { authorId, title, body: "A question for the colleagues about this subject.", ...extra },
  });
}

test("the post menu offers Report, Hide, Not interested, Mute and Block, and Blocked and muted undoes them", async ({
  page,
  baseURL,
  browser,
}, testInfo) => {
  await useFreshIp(page);
  const errors = collectErrors(page);
  const author = await doctorPage(page, baseURL!, "Dr E2E Menu Author");
  const id = stamp();
  const quiet = await makeTalk(author.id, `E2E not interested ${id}`);
  await makeTalk(author.id, `E2E mute ${id}`);
  const blockedAuthor = await otherMember(browser, baseURL!, {
    userType: "doctor",
    verificationStatus: "approved",
    name: "Dr E2E To Block",
  });
  const hated = await makeTalk(blockedAuthor.user.id, `E2E block ${id}`);

  await page.context().clearCookies();
  const viewer = await signInAs(page, baseURL!, { role: "user", userType: "customer", name: "E2E Viewer" });
  await page.goto(`/doctor-talk?q=${encodeURIComponent(`E2E not interested ${id}`)}`);
  const card = page.getByRole("article", { name: `E2E not interested ${id}` });
  await card.getByRole("button", { name: copy.menu.open }).click();
  const menu = page.getByRole("dialog", { name: copy.menu.title });
  for (const name of [
    copy.menu.hide,
    copy.safety.notInterested,
    copy.safety.mute("Dr E2E Menu Author"),
    copy.safety.block("Dr E2E Menu Author"),
    copy.menu.report,
  ]) {
    await expect(menu.getByRole("button", { name })).toBeVisible();
  }
  await page.screenshot({ path: `/tmp/e2e-shots/menu-${testInfo.project.name}.png` });
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // Not interested: only this post leaves the feed.
  await menu.getByRole("button", { name: copy.safety.notInterested }).click();
  await expect.poll(() => e2eDb().threadNotInterested.count({ where: { userId: viewer.id, threadId: quiet.id } })).toBe(1);
  await page.goto(`/doctor-talk?q=${encodeURIComponent(`E2E not interested ${id}`)}`);
  await expect(page.getByRole("article", { name: `E2E not interested ${id}` })).toHaveCount(0);

  // Mute: every post of that author leaves the feeds, with no notice.
  await page.goto(`/doctor-talk?q=${encodeURIComponent(`E2E mute ${id}`)}`);
  await page.getByRole("article", { name: `E2E mute ${id}` }).getByRole("button", { name: copy.menu.open }).click();
  await page.getByRole("dialog", { name: copy.menu.title }).getByRole("button", { name: copy.safety.mute("Dr E2E Menu Author") }).click();
  await expect.poll(() => e2eDb().userMute.count({ where: { muterId: viewer.id, mutedId: author.id } })).toBe(1);
  await page.goto(`/doctor-talk?q=${encodeURIComponent(`E2E mute ${id}`)}`);
  await expect(page.getByRole("article", { name: `E2E mute ${id}` })).toHaveCount(0);
  expect(await e2eDb().notification.count({ where: { userId: author.id } })).toBe(0);

  // Block, from the post's own page: confirm first.
  await page.goto(`/doctor-talk/${hated.id}`);
  await page.getByRole("button", { name: copy.menu.open }).click();
  await page.getByRole("button", { name: copy.safety.block("Dr E2E To Block") }).click();
  const confirm = page.getByRole("dialog", { name: copy.safety.blockTitle("Dr E2E To Block") });
  await expect(confirm.getByText(copy.safety.blockNote)).toBeVisible();
  await page.screenshot({ path: `/tmp/e2e-shots/block-confirm-${testInfo.project.name}.png` });
  await confirm.getByRole("button", { name: copy.safety.blockConfirm }).click();
  await expect.poll(() => e2eDb().userBlock.count({ where: { blockerId: viewer.id, blockedId: blockedAuthor.user.id } })).toBe(1);
  await page.goto(`/doctor-talk?q=${encodeURIComponent(`E2E block ${id}`)}`);
  await expect(page.getByRole("article", { name: `E2E block ${id}` })).toHaveCount(0);

  // The blocked member is only refused the reply: no reason is given.
  const blockerTalk = await makeTalk(viewer.id, `E2E blocker talk ${id}`);
  const blockedReply = await blockedAuthor.page.request.post(`/api/threads/${blockerTalk.id}/replies`, {
    headers: { origin: baseURL! },
    multipart: { body: "A reply that is refused" },
  });
  expect(blockedReply.status()).toBe(403);
  expect(JSON.stringify(await blockedReply.json())).not.toMatch(/block/i);
  await blockedAuthor.context.close();

  // The list under /account, with undo.
  await page.goto("/account");
  await page.getByRole("link", { name: copy.blockedList.link }).first().click();
  await expect(page).toHaveURL(/\/account\/blocked-and-muted$/);
  await expect(page.getByRole("heading", { name: copy.blockedList.title, level: 1 })).toBeVisible();
  await expect(page.getByText("Dr E2E To Block")).toBeVisible();
  await expect(page.getByText("Dr E2E Menu Author")).toBeVisible();
  await expect(page.getByText(`E2E not interested ${id}`)).toBeVisible();
  await page.screenshot({ path: `/tmp/e2e-shots/blocked-list-${testInfo.project.name}.png`, fullPage: true });
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole("button", { name: copy.blockedList.unblockFor("Dr E2E To Block") }).click();
  await expect(page.getByText(copy.blockedList.noBlocked)).toBeVisible();
  await page.getByRole("button", { name: copy.blockedList.unmuteFor("Dr E2E Menu Author") }).click();
  await expect(page.getByText(copy.blockedList.noMuted)).toBeVisible();
  await page.getByRole("button", { name: copy.blockedList.undoFor(`E2E not interested ${id}`) }).click();
  await expect(page.getByText(copy.blockedList.noNotInterested)).toBeVisible();
  await page.goto(`/doctor-talk?q=${encodeURIComponent(`E2E not interested ${id}`)}`);
  await expect(page.getByRole("article", { name: `E2E not interested ${id}` })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a clinical case opens only for verified professionals: page, search, feed and image files", async ({
  page,
  baseURL,
  browser,
}, testInfo) => {
  await useFreshIp(page);
  const author = await doctorPage(page, baseURL!, "Dr E2E Case Author");
  const word = `zqcase${stamp().replace("-", "")}`;
  const title = `E2E clinical ${word}`;

  await page.goto("/doctor-talk");
  const dialog = await openComposer(page, "photo");
  await fillPost(page, { title, body: `A clinical case about ${word} with long standing symptoms.`, topic: "Case Study" });
  // The tick and its privacy reminder appear for the two clinical topics only.
  await expect(dialog.getByLabel(copy.clinical.checkbox)).toBeVisible();
  await expect(dialog.getByText(copy.clinical.privacyReminder)).toBeVisible();
  await dialog.getByLabel(copy.v3.topic).selectOption({ label: "Ask a Question" });
  await expect(dialog.getByLabel(copy.clinical.checkbox)).toHaveCount(0);
  await dialog.getByLabel(copy.v3.topic).selectOption({ label: "Case Study" });
  await dialog.getByLabel(copy.clinical.checkbox).check();
  await page.screenshot({ path: `/tmp/e2e-shots/clinical-composer-${testInfo.project.name}.png` });
  await dialog.locator('input[name="images"]').setInputFiles({ name: "case.png", mimeType: "image/png", buffer: png });
  await dialog.getByRole("button", { name: copy.modal.preview, exact: true }).click();
  await expect(dialog.getByText(copy.clinical.audience)).toBeVisible();
  await dialog.getByRole("button", { name: copy.modal.post, exact: true }).click();
  await expect(dialog.getByRole("heading", { name: copy.modal.published })).toBeVisible();
  await dialog.getByRole("button", { name: copy.modal.done, exact: true }).click();
  await expect(postDialog(page)).toHaveCount(0);
  const thread = await e2eDb().thread.findFirstOrThrow({
    where: { title },
    select: { id: true, visibility: true, images: { select: { id: true } } },
  });
  expect(thread.visibility).toBe("restricted");
  const imageId = thread.images[0]!.id;

  // The author sees the badge on the post.
  await page.goto(`/doctor-talk/${thread.id}`);
  await expect(page.getByTestId("clinical-badge")).toHaveText(copy.clinical.badge);

  // A verified student opens the post, finds it in search and may fetch the image.
  const verified = await otherMember(browser, baseURL!, { userType: "student", verificationStatus: "approved", name: "E2E Verified Student" });
  expect((await verified.page.goto(`/doctor-talk/${thread.id}`))?.status()).toBe(200);
  await verified.page.goto(`/search?q=${word}&type=threads`);
  await expect(verified.page.getByText(title)).toBeVisible();
  await verified.page.goto(`/doctor-talk?q=${word}`);
  await expect(verified.page.getByRole("article", { name: title })).toBeVisible();
  expect((await verified.page.request.get(`/api/thread-images/${imageId}`)).status()).toBe(200);
  await verified.context.close();

  // A member whose profile is not verified, a customer and a visitor get nothing.
  for (const options of [
    { userType: "doctor", verificationStatus: "pending" as const, name: "E2E Pending Doctor" },
    { userType: "customer", verificationStatus: "none" as const, name: "E2E Plain Customer" },
  ]) {
    const member = await otherMember(browser, baseURL!, options);
    expect((await member.page.goto(`/doctor-talk/${thread.id}`))?.status()).toBe(404);
    await member.page.goto(`/search?q=${word}&type=threads`);
    await expect(member.page.getByText(title)).toHaveCount(0);
    await member.page.goto(`/doctor-talk?q=${word}`);
    await expect(member.page.getByText(title)).toHaveCount(0);
    expect((await member.page.request.get(`/api/thread-images/${imageId}`)).status()).toBe(404);
    // A saved item or a share link grants nothing: the same page, the same 404.
    await e2eDb().threadSave.create({ data: { threadId: thread.id, userId: member.user.id } });
    expect((await member.page.goto(`/doctor-talk/${thread.id}`))?.status()).toBe(404);
    await member.context.close();
  }
  const visitor = await browser.newContext({ baseURL });
  const visitorPage = await visitor.newPage();
  expect((await visitorPage.request.get(`/api/thread-images/${imageId}`)).status()).toBe(404);
  await visitorPage.goto(`/doctor-talk/${thread.id}`);
  await expect(visitorPage.getByText(title)).toHaveCount(0);
  await visitorPage.goto("/doctor-talk");
  await expect(visitorPage.getByText(title)).toHaveCount(0);
  await visitor.close();
  expect(author.id).toBeTruthy();
});

test("only roles with the media right attach photos or a video to a reply; the attachment shows on the reply", async ({
  page,
  baseURL,
  browser,
}, testInfo) => {
  await useFreshIp(page);
  const author = await doctorPage(page, baseURL!, "Dr E2E Media Author");
  const talk = await makeTalk(author.id, `E2E media ${stamp()}`);

  // A customer comments in text only, and a direct upload is refused.
  const customer = await otherMember(browser, baseURL!, { userType: "customer", verificationStatus: "none", name: "E2E Media Customer" });
  await customer.page.goto(`/doctor-talk/${talk.id}`);
  await expect(customer.page.getByRole("button", { name: copy.reply.submit, exact: true })).toBeVisible();
  await expect(customer.page.getByText(copy.media.replyAttach)).toHaveCount(0);
  const refused = await customer.page.request.post(`/api/threads/${talk.id}/replies`, {
    headers: { origin: baseURL! },
    multipart: { body: "With a photo", media: { name: "x.png", mimeType: "image/png", buffer: png } },
  });
  expect(refused.status()).toBe(403);
  expect(await e2eDb().threadReplyMedia.count({ where: { reply: { threadId: talk.id } } })).toBe(0);
  await customer.context.close();

  // A doctor attaches a photo, sees its preview, and the reply shows it.
  await page.goto(`/doctor-talk/${talk.id}`);
  await expect(page.getByText(copy.media.replyAttach)).toBeVisible();
  await page.getByLabel(copy.reply.label).fill("See the tongue in this photo.");
  await page.getByTestId("reply-media-input").setInputFiles({ name: "tongue.png", mimeType: "image/png", buffer: png });
  await expect(page.getByTestId("reply-previews").getByRole("img", { name: copy.media.replyPreview(1) })).toBeVisible();
  await page.screenshot({ path: `/tmp/e2e-shots/reply-media-${testInfo.project.name}.png` });
  await page.getByRole("button", { name: copy.reply.submit, exact: true }).click();
  await expect(page.getByText("See the tongue in this photo.")).toBeVisible();
  const photo = page.getByTestId("reply-media").getByRole("img", { name: copy.media.replyPhoto(1, "Dr E2E Media Author") });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);

  // A video on a reply, streamed with byte ranges.
  await page.getByLabel(copy.reply.label).fill("And a short video.");
  await page.getByTestId("reply-media-input").setInputFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: mp4 });
  await page.getByRole("button", { name: copy.reply.submit, exact: true }).click();
  await expect.poll(() => e2eDb().threadReplyMedia.count({ where: { contentType: "video/mp4", reply: { threadId: talk.id } } })).toBe(1);
  await expect(page.getByTestId("reply-media").locator("video")).toHaveCount(1);
  const video = await e2eDb().threadReplyMedia.findFirstOrThrow({ where: { contentType: "video/mp4", reply: { threadId: talk.id } } });
  const part = await page.request.get(`/api/thread-reply-media/${video.id}`, { headers: { range: "bytes=0-9" } });
  expect(part.status()).toBe(206);
  expect(part.headers()["content-range"]).toMatch(/^bytes 0-9\//);
  expect((await part.body()).length).toBe(10);
  expect(part.headers()["accept-ranges"]).toBe("bytes");
  expect((await page.request.get(`/api/thread-reply-media/${video.id}`, { headers: { range: "bytes=999999-" } })).status()).toBe(416);
  // Visitors never get reply media.
  const visitor = await browser.newContext({ baseURL });
  expect((await visitor.request.get(`/api/thread-reply-media/${video.id}`)).status()).toBe(404);
  await visitor.close();
});

test("a post with an uploaded video shows it with a preview, and streams with byte ranges", async ({
  page,
  baseURL,
}) => {
  await useFreshIp(page);
  await doctorPage(page, baseURL!, "Dr E2E Video Author");
  const title = `E2E video upload ${stamp()}`;
  await page.goto("/doctor-talk");
  const dialog = await openComposer(page, "video");
  await fillPost(page, { title, body: "A short video about a Panchakarma procedure.", topic: "Ask a Question" });
  await dialog.getByTestId("post-video-input").setInputFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: mp4 });
  await expect(dialog.getByLabel(copy.media.videoPreview)).toBeVisible();
  const id = await publish(page, title);
  await page.goto(`/doctor-talk/${id}`);
  const player = page.getByTestId("post-video").locator("video");
  await expect(player).toHaveCount(1);
  const row = await e2eDb().threadImage.findFirstOrThrow({ where: { threadId: id } });
  expect(row.contentType).toBe("video/mp4");
  const part = await page.request.get(`/api/thread-images/${row.id}`, { headers: { range: "bytes=4-11" } });
  expect(part.status()).toBe(206);
  expect((await part.body()).toString()).toBe("ftypisom");
  // Both a link and a file is refused.
  await page.goto("/doctor-talk");
  const again = await openComposer(page, "video");
  await fillPost(page, { title: `${title} two`, body: "A short video about a Panchakarma procedure.", topic: "Ask a Question" });
  await again.locator('input[name="link"]').fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  await again.getByTestId("post-video-input").setInputFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: mp4 });
  await again.getByRole("button", { name: copy.modal.preview, exact: true }).click();
  await expect(again.getByText(copy.errors.videoAndOther)).toBeVisible();
});
