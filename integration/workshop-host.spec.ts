import jsQR from "jsqr";
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// The normal CI companion is main until the API rolls out.
test("free workshop with real registration, reschedule and arrival", async ({
  page,
  browser,
  request,
}) => {
  test.skip(
    process.env.OPENBEE_HOST_REHEARSAL !== "1",
    "Opt in against the migrated disposable API.",
  );
  const fixture = JSON.parse(
    readFileSync(process.env.OQUPY_INTEGRATION_FIXTURE!, "utf8"),
  ) as { users: { purpose: string; refresh: string; id: string }[] };
  const account = (purpose: string) =>
    fixture.users.find((u) => u.purpose === purpose)!;
  const api = "http://127.0.0.1:4401/api/v1";
  const auth = await request.post(api + "/auth/refresh", {
    data: { refreshToken: account("admin").refresh },
  });
  expect(auth.ok()).toBe(true);
  const headers = {
    Authorization: "Bearer " + (await auth.json()).accessToken,
  };
  const attendee = await browser.newPage({ baseURL: "http://127.0.0.1:3101" });
  const guest = await browser.newPage();
  const setup = async (p: Page, role: string) => {
    await p.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.hostname === "127.0.0.1" && ["4401", "3101"].includes(url.port)
        ? route.continue()
        : route.abort();
    });
    if (!role) return;
    await p.addInitScript(
      (token) => localStorage.setItem("oqupy_refresh", token),
      account(role).refresh,
    );
  };
  const saved = new Map<
    string,
    { mode: string; testerIds: string[]; revision: number }
  >();
  try {
    for (const key of [
      "workshops",
      "workshop_editing",
      "workshop_attendance",
      "workshop_contacts",
      "workshop_passes",
      "public_workshop_links",
    ]) {
      const url = api + "/admin/features/" + key;
      const before = await (await request.get(url, { headers })).json();
      saved.set(url, before);
      const res = await request.patch(url, {
        headers,
        data: {
          mode: "everyone",
          testerIds: key === "workshops" ? [account("studio_owner").id] : [],
          expectedRevision: before.revision,
        },
      });
      expect(res.ok(), key).toBe(true);
    }
    await setup(page, "studio_owner");
    await setup(attendee, "student");
    await setup(guest, "");
    const click = (p: Page, name: string) =>
      p.getByRole("button", { name, exact: true }).click();
    const ist = new Date(Date.now() + 19800000 + 30 * 60000).toISOString();
    await page.goto("/workshops");
    await click(page, "Host a workshop");
    for (const [name, value] of [
      ["Workshop title", "Dance rehearsal"],
      ["Category", "Dance"],
      ["About this workshop", "Bring water"],
      ["Venue name", "Rehearsal hall"],
      ["Seats", "1"],
      ["Date (", ist.slice(0, 10)],
      ["Start in IST", ist.slice(11, 16)],
    ]) {
      await page.getByLabel(name).fill(value);
    }
    await click(page, "Publish workshop");
    await expect(
      page.getByRole("button", { name: "Refresh roster" }),
    ).toBeVisible();
    await guest.goto(page.url());
    const login = guest.getByRole("link", { name: "Sign in to register" });
    await expect(login).toHaveAttribute(
      "href",
      "/login?next=" + encodeURIComponent(new URL(page.url()).pathname),
    );
    await attendee.goto(page.url());
    await click(attendee, "Register");
    const mobileField = attendee.getByLabel("Mobile number (optional)", {
      exact: true,
    });
    await expect(
      mobileField.or(
        attendee.getByRole("checkbox", { name: /Share my WhatsApp/ }),
      ),
    ).toBeVisible();
    const supportsMobile = await mobileField.isVisible();
    if (supportsMobile) {
      await mobileField.fill("9876543210");
      await attendee
        .getByRole("checkbox", { name: /Send me WhatsApp/ })
        .click();
    } else {
      await attendee
        .getByRole("checkbox", { name: /Share my WhatsApp/ })
        .check();
      await attendee
        .getByLabel("WhatsApp number", { exact: true })
        .fill("9876543210");
    }
    await click(attendee, "Confirm registration");
    await expect(
      attendee.getByText("Your workshop pass", { exact: true }),
    ).toBeVisible();
    await guest.reload();
    await expect(guest.getByText("Full", { exact: true })).toBeVisible();
    await expect(login).toHaveCount(0);
    await expect(
      attendee.getByRole("button", { name: "Withdraw" }),
    ).toHaveCount(0);
    await click(page, "Refresh roster");
    await expect(page.getByText(/919876543210/)).toBeVisible();
    if (supportsMobile) {
      await expect(
        page.getByText(/Opted in to future workshop updates/),
      ).toBeVisible();
    }
    await page.getByText("Insights & feedback", { exact: true }).click();
    await expect(page.getByText(/1 of 2 tracked browsers/)).toBeVisible();
    await expect(page.getByText("50%", { exact: true })).toBeVisible();
    await page.getByText("Insights & feedback", { exact: true }).click();
    await click(page, "Edit workshop");
    await page
      .getByLabel("Date (")
      .fill(new Date(Date.parse(ist) + 60000).toISOString().slice(0, 10));
    await page
      .getByLabel("Start in IST")
      .fill(new Date(Date.parse(ist) + 60000).toISOString().slice(11, 16));
    await page.getByLabel("Workshop title").fill("Updated dance rehearsal");
    await click(page, "Review changes");
    await click(page, "Save changes");
    await expect(page.getByText(/Workshop updated/)).toBeVisible();
    await attendee.reload();
    await expect(
      attendee.getByText("Updated dance rehearsal", { exact: true }).first(),
    ).toBeVisible();
    // Feed the real attendee pass through the browser scanner. Only camera hardware is simulated.
    const qr = await attendee
      .getByAltText("Private workshop QR code")
      .getAttribute("src");
    if (!qr?.startsWith("data:image/png;base64,")) throw Error("Missing pass");
    await page.evaluate((src) => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => {
          const image = new Image();
          image.src = src;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const stream = canvas.captureStream(15);
          const timer = window.setInterval(() => {
            if (!stream.active) window.clearInterval(timer);
            else canvas.getContext("2d")!.drawImage(image, 0, 0);
          }, 75);
          return stream;
        },
      });
    }, qr);
    await click(page, "Scan QR pass");
    await page.getByText("1 checked in · 0 remaining").waitFor();
    await attendee.reload();
    await expect(
      attendee.getByText("Checked in", { exact: true }),
    ).toBeVisible();
    await expect(
      attendee.getByRole("button", { name: "Withdraw" }),
    ).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("1 checked in · 0 remaining")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit workshop" }),
    ).toHaveCount(0);
    await click(page, "Request feedback");
    await expect(page.getByText("0 of 1 responses")).toBeVisible();
    const pixels = await page
      .getByAltText("Shared workshop feedback QR code")
      .evaluate(async (node) => {
        const image = node as HTMLImageElement;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 245;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0, 245, 245);
        return Array.from(context.getImageData(0, 0, 245, 245).data);
      });
    const decoded = jsQR(Uint8ClampedArray.from(pixels), 245, 245);
    const target = new URL(decoded!.data);
    expect(target.origin).toBe("https://openbee.in");
    expect(target.pathname + target.search).toBe(
      new URL(page.url()).pathname + "?feedback=1",
    );
    // Keep this rehearsal isolated. Only the origin changes.
    await attendee.goto(target.pathname + target.search);
    await click(attendee, "5 out of 5");
    await attendee
      .getByPlaceholder(/Optional · up to/)
      .fill("Loved the choreography");
    await click(attendee, "Send feedback");
    await expect(attendee.getByText(/Thanks for sharing/)).toBeVisible();
    await expect(page.getByText("1 of 1 responses")).toBeVisible({
      timeout: 12000,
    });
    await expect(page.getByText("Loved the choreography")).toHaveCount(0);
    await click(page, "Done");
    await page.getByText("Insights & feedback", { exact: true }).click();
    await expect(page.getByText("Loved the choreography")).toBeVisible();
    await attendee.reload();
    await expect(attendee.getByText(/Thanks for sharing/)).toBeVisible();
  } finally {
    await guest.close();
    await attendee.close();
    for (const [url, { mode, testerIds }] of saved) {
      const current = await (await request.get(url, { headers })).json();
      expect(
        (
          await request.patch(url, {
            headers,
            data: { mode, testerIds, expectedRevision: current.revision },
          })
        ).ok(),
      ).toBe(true);
    }
  }
});
