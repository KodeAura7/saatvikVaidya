import { expect, test } from "@playwright/test";
import { quiz } from "@/content/quiz";

test("signed-out visitors can try the wheel and the scratch card", async ({ page }) => {
  await page.goto("/quiz/spin");
  await page.getByRole("button", { name: quiz.daily.spin.spin }).click();
  await expect(page.getByText(quiz.daily.scratch.practiceDone)).toBeVisible({ timeout: 10_000 });

  await page.goto("/quiz/scratch");
  const card = page.getByTestId("scratch-card");
  await expect(card).toBeVisible();
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + 8, box.y + 14);
  await page.mouse.down();
  for (let row = 0; row < 6; row++) {
    const y = box.y + 14 + row * ((box.height - 28) / 5);
    await page.mouse.move(box.x + (row % 2 ? box.width - 8 : 8), y, { steps: 14 });
    await page.mouse.move(box.x + (row % 2 ? 8 : box.width - 8), y, { steps: 14 });
  }
  await page.mouse.up();
  await expect(page.getByText(quiz.daily.scratch.practiceDone)).toBeVisible();
});
