import { expect, test, type Page } from "@playwright/test";
import type { BookingDto } from "@oviyam/shared";
import { signIn } from "./helpers";

const testBooking = (overrides: Partial<BookingDto>): BookingDto => ({
  id: "bk-test",
  code: "BK-TEST",
  customer: { id: "customer-test", name: "Test Customer", email: "customer@oviyam.demo" },
  photographer: {
    id: "photographer-test",
    name: "Karthik Viswanathan",
    business: "Karthik Photography",
    canDesign: true,
  },
  occasion: "Engagement",
  eventDate: "2026-12-20",
  packageName: "Silver day",
  amount: 35_000,
  status: "scheduled",
  albumPreference: "discuss",
  createdAt: "2026-12-01T00:00:00.000Z",
  timeline: [],
  ...overrides,
});

const packages = [
  { id: "pkg-petite", key: "petite", name: "Petite", pages: 16, photos: "40", size: "8 × 8", price: 5_500, blurb: "" },
  { id: "pkg-classic", key: "classic", name: "Classic", pages: 24, photos: "60", size: "10 × 10", price: 8_000, blurb: "" },
  { id: "pkg-heirloom", key: "heirloom", name: "Heirloom", pages: 40, photos: "100", size: "12 × 12", price: 12_500, blurb: "" },
];

async function mockWorkspace(page: Page, bookings: BookingDto[]) {
  await page.route("**/api/bookings", (route) => route.fulfill({ json: { data: bookings } }));
  await page.route("**/api/albums", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/meta/packages", (route) => route.fulfill({ json: { data: packages } }));
}

test("scheduled booking shows the scheduled next step, not the closed fallback", async ({ page }) => {
  await mockWorkspace(page, [testBooking({ code: "BK-TEST-SCHEDULED" })]);
  await signIn(page, "customer@oviyam.demo");
  await page.goto("/bookings");

  const card = page.locator("article").filter({ hasText: "BK-TEST-SCHEDULED" });
  await expect(card).toHaveCount(1);
  await expect(
    card.getByText("Your shoot is scheduled. The studio will share final details before the day."),
  ).toBeVisible();
  await expect(card.getByText("This booking is closed.")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Cancel request" })).toHaveCount(0);
});

test("album dialog keeps the default package selected and clears it for the photographer", async ({
  page,
}) => {
  await mockWorkspace(page, [
    testBooking({
      code: "BK-TEST-COMPLETED",
      status: "shoot_completed",
      albumPreference: "oviyam",
      albumProvider: null,
    }),
  ]);
  await signIn(page, "customer@oviyam.demo");
  await page.goto("/bookings");

  await page.getByRole("button", { name: "Choose the album" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("radio")).toHaveCount(3);

  const classic = dialog.getByRole("radio", { name: /Classic/ });
  const heirloom = dialog.getByRole("radio", { name: /Heirloom/ });
  const photographer = dialog.getByRole("button", { name: /The photographer/ });

  await expect(classic).toHaveAttribute("aria-checked", "true");
  await expect(heirloom).toHaveAttribute("aria-checked", "false");

  await photographer.click();
  await expect(photographer).toHaveAttribute("aria-pressed", "true");
  await expect(classic).toHaveAttribute("aria-checked", "false");

  await classic.click();
  await expect(classic).toHaveAttribute("aria-checked", "true");
  await expect(heirloom).toHaveAttribute("aria-checked", "false");
});
