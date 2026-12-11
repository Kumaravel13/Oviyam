import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

/**
 * Responsive regressions: the pages below must fit the viewport at phone,
 * tablet, phone-landscape and desktop widths, and the hero headings must keep
 * scaling with the viewport instead of snapping to one fixed size.
 *
 * Routes already rendered by the smoke spec are only revisited here for layout;
 * the smoke spec does not assert overflow or type size.
 */

interface Viewport {
  name: string;
  width: number;
  height: number;
}

// Ordered by width, narrowest first, so type-size growth can be compared.
const viewports: Viewport[] = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "phone-landscape", width: 844, height: 390 },
  { name: "desktop", width: 1440, height: 900 },
];

const publicRoutes = ["/", "/locations"];
const customerRoutes = ["/bookings"];
const adminRoutes = ["/admin/orders"];

// The clamp() heroes render at roughly 34–70px across these widths. Slightly
// wider bounds still catch a fixed size or an oversized heading without
// pinning the exact design values.
const minHeadingPx = 32;
const maxHeadingPx = 72;

async function expectOverflow(page: Page, path: string, viewport: Viewport) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(
    overflow,
    `${path} overflows horizontally at ${viewport.name} (${viewport.width}×${viewport.height})`,
  ).toBeLessThanOrEqual(1);
}

async function headingPx(page: Page) {
  return page
    .getByRole("heading", { level: 1 })
    .first()
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
}

test.describe("responsive layout", () => {
  // Four viewports of live pages need more than the default 30s per test.
  test.describe.configure({ timeout: 120_000 });

  test("public pages fit and their headings scale across viewports", async ({ page }) => {
    const sizes: { landing: number; locations: number }[] = [];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto("/");
      await expectOverflow(page, "/", viewport);
      const landing = await headingPx(page);

      await page.goto("/locations");
      await expectOverflow(page, "/locations", viewport);
      const locations = await headingPx(page);

      for (const [path, size] of [
        ["/", landing],
        ["/locations", locations],
      ] as const) {
        expect(size, `${path} heading is too small at ${viewport.name}`).toBeGreaterThanOrEqual(
          minHeadingPx,
        );
        expect(size, `${path} heading is too large at ${viewport.name}`).toBeLessThanOrEqual(
          maxHeadingPx,
        );
      }

      sizes.push({ landing, locations });
    }

    // Fixed type measures the same at every width; the clamp() heroes must grow.
    const phone = sizes[0];
    const desktop = sizes[sizes.length - 1];
    expect(desktop.landing, "landing heading does not grow with the viewport").toBeGreaterThan(
      phone.landing,
    );
    expect(desktop.locations, "locations heading does not grow with the viewport").toBeGreaterThan(
      phone.locations,
    );
  });

  test("customer workspace pages fit every viewport without overflow", async ({ page }) => {
    await signIn(page, "sneha@oviyam.demo");
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const path of customerRoutes) {
        await page.goto(path);
        await expectOverflow(page, path, viewport);
      }
    }
  });

  test("admin tables fit every viewport without overflow", async ({ page }) => {
    await signIn(page, "admin@oviyam.demo");
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const path of adminRoutes) {
        await page.goto(path);
        await expectOverflow(page, path, viewport);
      }
    }
  });
});
