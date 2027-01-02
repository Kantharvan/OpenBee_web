import { expect, test } from "@playwright/test";

for (const colorScheme of ["light", "dark"] as const) {
  test(`guest can find policies and contact support in ${colorScheme} mode`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ colorScheme });
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({ status: 503, json: {} }),
    );
    await page.goto("/studios");
    const nav = page.getByRole("navigation", { name: "About and support" });
    for (const [link, title] of [
      ["About", "About OpenBee"],
      ["Privacy", "Privacy policy"],
      ["Terms", "Terms of use"],

      ["Contact", "Contact OpenBee"],
    ]) {
      await nav.getByRole("link", { name: link }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();
      await expect(nav.getByRole("link", { name: link })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      if (link === "Terms") {
        await expect(page.getByText(/If OpenBee cancels a workshop, you’ll receive a full refund/)).toBeVisible();
        await expect(page.getByRole("link",{name:"Contact OpenBee"})).toHaveAttribute("href","/contact");
      }
      if (link === "Contact")
        await page.screenshot({
          path: info.outputPath(link + ".png"),
          fullPage: true,
        });
    }
    await expect(nav.getByText(/cancellations/i)).toHaveCount(0);
    await expect(page.locator("main a").first()).toHaveAttribute("href","https://wa.me/919481830029");
    await page.goto("/cancellation");
    await expect(page).toHaveURL(/\/contact$/);
    for (const addr of ["hello@openbee.in", "workshops@openbee.in"])
      await expect(page.getByRole("link", { name: addr })).toHaveAttribute(
        "href",
        "mailto:" + addr,
      );
    for (const path of ["/login", "/workshops"]) {
      await page.goto(path);
      await expect(nav.getByRole("link", { name: "Privacy" })).toHaveAttribute(
        "href",
        "/privacy",
      );
    }
  });
}
