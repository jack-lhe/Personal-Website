import { test, expect } from "@playwright/test";

const intro = (p) => p.getByTestId("intro");
const phase = (p, name) => expect(intro(p)).toHaveAttribute("data-phase", name, { timeout: 20000 });
const idle = (p) => phase(p, "idle");
const desktop = (p) => expect(p.getByText("Developed by Jack He")).toBeVisible({ timeout: 40000 });

test("space plays the intro and opens the desktop", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await expect(page.getByText("press any key to start")).toBeVisible();
  await page.keyboard.press("Space");
  await phase(page, "login");
  await desktop(page);
  await expect(intro(page)).toHaveCount(0, { timeout: 15000 });
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("holding a key does not restart the intro", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.keyboard.down("Space");
  await expect(intro(page)).toHaveAttribute("data-phase", /boot|zoom/, { timeout: 20000 });
  await page.keyboard.down("Space");
  await expect(intro(page)).not.toHaveAttribute("data-phase", "hand");
  await desktop(page);
  await expect(intro(page)).toHaveCount(0, { timeout: 15000 });
});

test("clicking the computer starts the intro, clicking a prop does not", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.click(425, 540); // the cat
  await page.waitForTimeout(300);
  await idle(page);
  await page.mouse.click(640, 405); // the screen
  await expect(intro(page)).not.toHaveAttribute("data-phase", "idle");
});

test("skip is remembered, and Show Desk brings the intro back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "skip intro" }).click();
  await desktop(page);
  const files = [];
  page.on("request", (r) => files.push(r.url()));
  await page.reload();
  await desktop(page);
  expect(files.filter((u) => u.includes("DeskScene"))).toEqual([]);
  await page.getByRole("button", { name: /start/i }).click();
  await page.getByText("Show Desk").click();
  await idle(page);
  await page.reload();
  await idle(page);
});

test("the keyboard can reach and use the skip button", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.getByRole("button", { name: "skip intro" }).focus();
  await page.keyboard.press("Space");
  await desktop(page);
  await expect(intro(page)).toHaveCount(0);
});

test("skip is one press, without a box to tick", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("button", { name: "skip intro" }).click();
  await desktop(page);
});

test("skip works while the scene is still loading", async ({ page }) => {
  await page.route(/DeskScene/, () => {}); // never answers
  await page.goto("/");
  await page.getByRole("button", { name: "skip intro" }).click();
  await desktop(page);
});

test("a failed scene opens the desktop", async ({ page }) => {
  await page.route(/DeskScene.*\.js/, (r) => r.abort());
  await page.goto("/");
  await desktop(page);
});

test("a scene that never loads opens the desktop after 15 seconds", async ({ page }) => {
  await page.clock.install();
  await page.route(/DeskScene/, () => {});
  await page.goto("/");
  await expect(intro(page)).toHaveAttribute("data-phase", "loading");
  await page.clock.fastForward(15100);
  await desktop(page);
});

test("a lost graphics context opens the desktop", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.evaluate(() => document.querySelector("canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
  await desktop(page);
});

test("small windows go straight to the desktop", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/");
  await desktop(page);
  await expect(intro(page)).toHaveCount(0);
});

test("reduced motion still reaches the desktop", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await idle(page);
  await page.keyboard.press("a");
  await phase(page, "login");
  await desktop(page);
});

test("a tab opened in the background keeps the intro for when it is seen", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    window.__hidden = true;
    Object.defineProperty(document, "hidden", { get: () => window.__hidden });
  });
  await page.route(/DeskScene/, () => {}); // nothing draws while hidden
  await page.goto("/");
  await expect(intro(page)).toHaveAttribute("data-phase", "loading");
  await page.clock.fastForward(60000);
  await expect(intro(page)).toHaveAttribute("data-phase", "loading");
  await page.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event("visibilitychange")); });
  await page.clock.fastForward(15100);
  await desktop(page);
});

test("a desktop that fails to load offers a reload, not a black page", async ({ page }) => {
  await page.route(/App-.*\.js/, (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "skip intro" }).click();
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
});

test("the keyboard cannot reach the desktop hidden under the login", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.keyboard.press("Space");
  await phase(page, "login");
  await page.getByText("Developed by Jack He").waitFor({ state: "attached" });
  for (let i = 0; i < 4; i++) { // only the intro's own sound button answers
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("[data-testid=intro]"))).toBe(true);
  }
  await expect(intro(page)).toHaveCount(0, { timeout: 15000 });
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
});

test("going back to the desk closes the desktop's audio", async ({ page }) => {
  await page.addInitScript(() => {
    window.__audio = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(...a) { super(...a); window.__audio.push(this); } };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "skip intro" }).click();
  await desktop(page);
  await page.getByRole("button", { name: /start/i }).click();
  await page.getByText("Show Desk").click();
  await idle(page);
  // The first intro's, the desktop's, and the one at the desk: the visitor has pressed before, so its room is heard at once.
  expect(await page.evaluate(() => window.__audio.map((a) => a.state))).toEqual(["closed", "closed", "running"]);
});

test("a missing model opens the desktop", async ({ page }) => {
  let asked = 0;
  await page.route(/desk\/models\/.*\.glb/, (r) => { asked += 1; r.fulfill({ status: 404 }); });
  await page.goto("/");
  await desktop(page);
  expect(asked).toBeGreaterThan(0);
});

test("skipping while the models load cancels the downloads", async ({ page }) => {
  const cancelled = [];
  page.on("requestfailed", (r) => cancelled.push(r.url()));
  const asked = page.waitForRequest(/pc\.glb/);
  await page.route(/desk\/models\//, () => {}); // never answers
  await page.goto("/");
  await asked;
  await page.getByRole("button", { name: "skip intro" }).click();
  await desktop(page);
  await expect.poll(() => cancelled.some((u) => u.includes("pc.glb"))).toBe(true);
});

// Share of the window covered by a color, allowing for the tube's tint.
const share = async (page, color) => {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async ([data, [r, g, b]]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const c = new OffscreenCanvas(image.width, image.height).getContext("2d");
    c.drawImage(image, 0, 0);
    const d = c.getImageData(0, 0, image.width, image.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - r) < 45 && Math.abs(d[i + 1] - g) < 45 && Math.abs(d[i + 2] - b) < 45) n += 1;
    return n / (d.length / 4);
  }, [png, color]);
};

for (const [name, size] of [["wide", { width: 1280, height: 720 }], ["very wide", { width: 1720, height: 720 }]]) {
  test(`the sign-in window is shown on the computer's own glass, ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await page.goto("/");
    await idle(page);
    await page.clock.pauseAt(Date.now() + 60000); // from here on, time moves only when told to
    await page.keyboard.press("Space");
    await page.clock.runFor(700);
    await expect(intro(page)).toHaveAttribute("data-phase", "login");
    await expect(page.locator("canvas")).toHaveCount(1);
    // Fades run on real time, which the paused clock does not hold: wait for all that end.
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime < Infinity).map((a) => a.finished)));
    expect(await share(page, [192, 192, 192])).toBeGreaterThan(0.1); // window gray
    expect(await share(page, [0, 128, 128])).toBeGreaterThan(0.3);
  });
}

test("the desktop draws itself piece by piece, as Windows 95 did, and nothing is ever see-through", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.evaluate(() => {
    window.__seen = [];
    const shown = (el) => Boolean(el) && getComputedStyle(el).visibility === "visible";
    const watch = () => {
      const intro = document.querySelector("[data-testid=intro]");
      const parts = ["wallpaper", "taskbar", "icons", "window"].filter((n) => shown(document.querySelector(`[data-part=${n}]`)));
      const windows = [...document.querySelectorAll("[data-part=window]")].filter(shown).length;
      const count = (n) => [...document.querySelectorAll(n)].filter(shown).length;
      const icons = count("[data-part=icons] > *"), tasks = count("[data-part=task]");
      window.__seen.push({ icons, tasks, intro: shown(intro), opacity: intro ? Number(getComputedStyle(intro).opacity) : 1, parts, windows, busy: document.body.classList.contains("app-launching") });
      if (intro) requestAnimationFrame(watch);
    };
    watch();
  });
  await page.keyboard.press("Space");
  await expect(intro(page)).toHaveCount(0, { timeout: 45000 });
  const seen = await page.evaluate(() => window.__seen);
  expect(seen.every((s) => s.opacity === 1)).toBe(true);
  const after = seen.filter((s) => !s.intro); // the sign-in is gone at once
  const steps = [...new Set(after.map((s) => s.parts.join(" ")))];
  expect(steps[0]).toBe(""); // plain teal
  expect(steps.at(-1)).toBe("wallpaper taskbar icons window");
  expect(steps.length).toBeGreaterThan(3);
  expect(after.find((s) => s.windows > 0).windows).toBe(1); // the windows open one after another
  expect(after.every((s) => s.tasks === s.windows)).toBe(true); // a window and its taskbar button come together
  // The icons come one by one. A busy computer may skip frames, so read the times they are given.
  const times = await page.evaluate(() => [...document.querySelectorAll("[data-part=icons] > *")].map((el) => parseFloat(getComputedStyle(el).getPropertyValue("--after")) || 0));
  expect(new Set(times).size).toBe(times.length);
  expect(times.length).toBeGreaterThan(4);
  expect(after.every((s, i) => i === 0 || s.icons >= after[i - 1].icons)).toBe(true);
  expect(after[0].busy).toBe(true); // the hourglass stays until all is there
  await expect(page.locator("body")).not.toHaveClass(/app-launching/);
});

test("a missing sign-in picture opens the desktop", async ({ page }) => {
  await page.route(/win95\.png/, (r) => r.fulfill({ status: 404 }));
  await page.goto("/");
  await desktop(page);
});

test("the darker edges draw the eye to the computer, never catch a click, and are gone in the sign-in", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  const edges = page.getByTestId("intro-edges");
  await expect(edges).toHaveCSS("opacity", "1");
  await expect(edges).toHaveCSS("pointer-events", "none");
  await page.keyboard.press("Space");
  await phase(page, "login");
  await expect(edges).toHaveCSS("opacity", "0");
});
