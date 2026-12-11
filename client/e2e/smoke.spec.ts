import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe("Oviyam smoke", () => {
  test("discovery lists verified studios with working filters", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Book the shoot");
    await expect(page.getByText("Karthik Photography")).toBeVisible();

    await page.getByLabel("Search studios").fill("Divya");
    await expect(page.getByText("Divya Lens Studio")).toBeVisible();
    await expect(page.getByText("Karthik Photography")).toHaveCount(0);
  });

  test("studio profile shows packages and a booking entry point", async ({ page }) => {
    await page.goto("/photographers/karthik");
    await expect(page.getByText("Verified by Oviyam")).toBeVisible();
    await expect(page.getByRole("link", { name: /Request booking/i }).first()).toBeVisible();
  });

  test("customer lands in My bookings and cannot open the admin workspace", async ({ page }) => {
    await signIn(page, "customer@oviyam.demo");
    await page.goto("/bookings");
    await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /Book the shoot/ })).toBeVisible();
  });

  test("a customer sees the proof approval gate on their album", async ({ page }) => {
    await signIn(page, "sneha@oviyam.demo");
    await page.goto("/bookings");
    await page.getByRole("link", { name: /Open album order/i }).first().click();
    await expect(page).toHaveURL(/\/albums\//);
    await expect(page.getByRole("heading", { name: "Classic for Sneha" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve the proof" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Request changes" })).toBeVisible();
    await expect(
      page.getByText("Printing never starts before the customer approves the proof."),
    ).toBeVisible();
  });

  test("each staff role lands on its own workspace", async ({ page }) => {
    await signIn(page, "photographer@oviyam.demo");
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole("heading", { name: "Karthik Photography" })).toBeVisible();

    await page.context().clearCookies();
    await signIn(page, "designer@oviyam.demo");
    await expect(page).toHaveURL(/\/designer$/);
    await expect(page.getByText("Design queue").first()).toBeVisible();

    await page.context().clearCookies();
    await signIn(page, "delivery@oviyam.demo");
    await expect(page).toHaveURL(/\/delivery$/);
    await expect(page.getByText("My deliveries").first()).toBeVisible();

    await page.context().clearCookies();
    await signIn(page, "admin@oviyam.demo");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("link", { name: "Verification", exact: true }).first()).toBeVisible();
  });

  test("keyboard focus is visible on form fields", async ({ page }) => {
    await page.goto("/login");
    await page.keyboard.press("Tab");
    await page.getByLabel("Email").focus();
    const outline = await page
      .getByLabel("Email")
      .evaluate((el) => getComputedStyle(el).outlineStyle + " " + getComputedStyle(el).outlineWidth);
    expect(outline).not.toBe("none 0px");
  });

  test("register page offers account creation", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByLabel("Full name")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Create account/i })).toBeVisible();
  });

  test("unknown routes show the not-found page", async ({ page }) => {
    await page.goto("/this-does-not-exist");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("not part of the album");
    await expect(page.getByRole("link", { name: "Browse photographers" })).toBeVisible();
  });
});
