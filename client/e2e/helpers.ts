import type { Page } from "@playwright/test";

export const demoPassword = "Demo@123";

export async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(demoPassword);
  // Wait for the redirect away from /login: the button label changes to
  // "Signing in" while the request is in flight, so a label check is not enough.
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15_000 }),
    page.getByRole("button", { name: /^Sign in$/ }).click(),
  ]);
}
