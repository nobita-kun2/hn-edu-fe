// oxlint-disable-next-line no-unused-expressions -- Playwright CLI evaluates this function directly.
async page => {
  // Run with playwright-cli run-code --filename scripts/motion-smoke.js in a local admin session.
  const origin = new URL(page.url()).origin;
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) throw Error("Local development only");
  const check = (ok, reason) => { if (!ok) throw Error(reason); };
  const view = page.viewportSize();
  let writes = 0;
  const guard = async route => {
    const req = route.request();
    if (req.method() === "GET" && new URL(req.url()).pathname.endsWith("/programs/get-list-program")) {
      const items = new URL(req.url()).searchParams.has("query") ? [] :
        [{ id: -1, name: "Motion fixture", visibleOnHomepage: false, createdAt: "2026-01-01T09:00:00" }];
      return route.fulfill({ json: { code: "1000", result: {
        page: 0, size: 10, totalElements: items.length, totalPages: items.length, items,
      } } });
    }
    if (["GET", "OPTIONS", "HEAD"].includes(req.method())) return route.continue();
    writes++;
    return route.fulfill({ status: 409, json: { code: "409", message: "Motion smoke test" } });
  };
  await page.route("**/api/**", guard);
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(origin + "/admin/programs");
    await page.locator("tbody tr").first().waitFor({ timeout: 10000 });
    const filter = page.locator(".searchable-select-trigger").first();
    await filter.click();
    await page.getByRole("combobox").waitFor();
    await page.keyboard.press("Escape");
    check(await filter.evaluate(el => el === document.activeElement), "Dropdown focus");
    const search = page.locator(".admin-list-filters input[type=search]").first();
    await search.fill("no-match-smoke-test");
    await page.locator(".handoff[aria-busy=true] [inert]").first().waitFor();
    await page.locator(".handoff[aria-busy=false]").first().waitFor();
    await search.fill("");
    const remove = page.locator("tbody tr").filter({ hasText: "Motion fixture" }).locator(".admin-btn--danger");
    await remove.click();
    const hold = page.locator(".hold-action");
    await hold.click();
    await hold.hover();
    await page.mouse.down();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1250);
    await page.mouse.up();
    check(!writes && await hold.isVisible(), "Premature confirmation");
    await hold.click({ delay: 1300 });
    await page.waitForTimeout(300);
    check(writes === 1 && !await hold.isVisible(), "Expected one intercepted deletion");
    await remove.click();
    await hold.press("Enter");
    await page.keyboard.press("Escape");
    check(writes === 1, "Keyboard fallback must allow cancellation");
    await page.setViewportSize({ width: 390, height: 810 });
    await page.locator("tbody .admin-btn--neutral").first().click();
    const toggle = page.getByRole("switch").first();
    const before = await toggle.isChecked();
    await toggle.focus();
    await page.keyboard.press("Space");
    check(before !== await toggle.isChecked(), "Keyboard switch");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await page.locator(".notification-bell-btn").click();
    const panel = page.locator("#notification-panel");
    await panel.waitFor();
    check(await panel.evaluate(el => getComputedStyle(el).transform === "none"), "Reduced motion");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Mobile overflow");
    await page.keyboard.press("Escape");
    return "Motion checks passed";
  } finally {
    await page.unroute("**/api/**", guard);
    await page.emulateMedia({ reducedMotion: null });
    if (view) await page.setViewportSize(view);
  }
}
