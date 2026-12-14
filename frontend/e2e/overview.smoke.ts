import { expect, test } from "@playwright/test";
import { registerAccount } from "./support";

test("all dashboard modules fit the desktop and details return to their module", async ({
  context,
  page,
  baseURL,
}) => {
  await registerAccount(context, baseURL ?? "");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(page.locator('section[aria-labelledby^="module-"]')).toHaveCount(
    9,
  );
  expect(
    await page.evaluate(() => ({
      horizontal: document.documentElement.scrollWidth > innerWidth,
      vertical: document.documentElement.scrollHeight > innerHeight,
    })),
  ).toEqual({ horizontal: false, vertical: false });

  const moduleLink = page.locator("#module-electricity").getByRole("link");
  await moduleLink.click();
  await expect(page).toHaveURL(/\/elekter$/);
  const detail = page.getByRole("dialog", { name: "Elekter" });
  await expect(detail).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/$/);
  await expect(moduleLink).toBeFocused();
});

test("mobile details fill the viewport and browser back returns to the overview", async ({
  context,
  page,
  baseURL,
}) => {
  await registerAccount(context, baseURL ?? "");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("#module-weather").getByRole("link").click();
  const detail = page.getByRole("dialog", { name: "Ilm" });
  await expect(detail).toBeVisible();
  expect(await detail.boundingBox()).toEqual({
    x: 0,
    y: 0,
    width: 375,
    height: 812,
  });
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(detail).toHaveCount(0);
});
