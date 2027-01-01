import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { createSmall } from "../src/history/small";
import { settings } from "../src/settings";
import { galaxyPicture, nextPicture, waitUntilDrawn } from "./drawn";

const small = createSmall();
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const help = (page: Page) => page.getByRole("dialog", { name: "Keyboard shortcuts" });
const shownDate = async (page: Page) =>
  Date.parse((await page.locator("time").getAttribute("datetime")) ?? "");

/** Every problem that axe finds, in a form that says where it is. */
async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  return violations.flatMap(({ id, nodes }) => nodes.map(({ target }) => `${id}: ${target.join(" ")}`));
}

/** Clicks until nothing matches, for things that stop matching once clicked. */
async function clickEach(page: Page, selector: string) {
  const left = page.locator(selector);
  for (let count = await left.count(); count > 0; count--) {
    await left.first().click();
    await expect(left).toHaveCount(count - 1);
  }
}

for (const [name, viewport] of [
  ["a desktop", { width: 1280, height: 720 }],
  ["a phone", { width: 390, height: 844 }],
] as const) {
  test.describe(`automated checks on ${name}`, () => {
    test.use({ viewport });

    test("find no problems", async ({ page }) => {
      await page.goto("/?dataset=small&date=2026-03-10&ship=ada");
      await waitUntilDrawn(page);
      expect(await problems(page)).toEqual([]);

      await clickEach(page, "details:not([open]) > summary");
      await page.getByLabel("Planet").selectOption("api");
      expect(await problems(page)).toEqual([]);

      await clickEach(page, ".options[open] > summary");
      await button(page, "Keyboard").click();
      await expect(help(page)).toBeVisible();
      expect(await problems(page)).toEqual([]);

      await page.goto("/credits");
      expect(await problems(page)).toEqual([]);
    });
  });
}

test.describe("by keyboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/?dataset=small&date=2026-03-10&follow=off");
    await waitUntilDrawn(page);
  });

  test("shortcuts control time", async ({ page }) => {
    const start = await shownDate(page);
    await page.keyboard.press("Space");
    await expect(button(page, "Pause")).toBeVisible();
    await expect.poll(() => shownDate(page)).toBeGreaterThan(start);
    await page.keyboard.press("Space");
    await expect(button(page, "Pause")).toBeHidden();

    const paused = await shownDate(page);
    const next = small.events.find(({ time }) => time > paused)?.time;
    await page.keyboard.press(".");
    expect(await shownDate(page)).toBe(next);
    await page.keyboard.press(",");
    expect(await shownDate(page)).toBeLessThanOrEqual(paused);

    const speed = page.getByLabel("Speed");
    await page.keyboard.press("]");
    await expect(speed.locator("option:checked")).toHaveText("1 day per second");
    await page.keyboard.press("[");
    await page.keyboard.press("[");
    await expect(speed.locator("option:checked")).toHaveText("1 hour per second");
  });

  test("shortcuts choose what to look at, and say so", async ({ page }) => {
    const [first, second] = small.repos;
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText(`Looking at ${first?.name}`)).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText(`Looking at ${second?.name}`)).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText(`Looking at ${first?.name}`)).toBeVisible();
    await expect(page.getByLabel("Planet")).toHaveValue(first?.id ?? "");

    await page.keyboard.press("f");
    await expect(page.getByLabel("Following")).toHaveValue("ada");
    await page.keyboard.press("Escape");
    await expect(page.getByLabel("Following")).toHaveValue("");

    // A list that was just used still has the focus.
    await page.getByLabel("Planet").focus();
    await page.getByLabel("Planet").selectOption(second?.id ?? "");
    await page.keyboard.press("Escape");
    await expect(page.getByLabel("Planet")).toHaveValue("");
  });

  test("shortcuts turn and zoom the camera", async ({ page }) => {
    const start = await galaxyPicture(page);
    await page.keyboard.press("Shift+ArrowRight");
    const turned = await galaxyPicture(page);
    expect(turned.equals(start)).toBe(false);
    await page.keyboard.press("+");
    expect((await galaxyPicture(page)).equals(turned)).toBe(false);
  });

  test("a focused control keeps its own keys", async ({ page }) => {
    const slider = page.getByRole("slider", { name: "Date" });
    const before = await shownDate(page);
    await slider.press("ArrowRight");
    expect(await shownDate(page)).toBe(before + settings.playback.sliderStep);
    await expect(page.getByText("Looking at")).toBeHidden();

    await button(page, "Overview").press("Space");
    await expect(button(page, "Play")).toBeVisible();
  });

  test("the help lists the shortcuts, and can turn them off for good", async ({ page }) => {
    await button(page, "Keyboard").press("Enter");
    await expect(help(page).getByText("Play or pause")).toBeVisible();
    // The dialog has the keyboard to itself.
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("Looking at")).toBeHidden();
    await help(page).getByLabel("Use these shortcuts").press("Space");
    await page.keyboard.press("Escape");
    await expect(help(page)).toBeHidden();
    await expect(button(page, "Keyboard")).toBeFocused();

    await page.reload();
    await waitUntilDrawn(page);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("Looking at")).toBeHidden();
  });

  test("Tab reaches every control, and shows where it is", async ({ page }) => {
    const controls = "button, select, input, summary, a, .commits";
    const count = await page.locator(controls).filter({ visible: true }).count();
    const reached = new Set<string>();
    for (let i = 0; i < count; i++) {
      await page.keyboard.press("Tab");
      const { name, outline } = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        const { outlineStyle, outlineWidth } = getComputedStyle(element);
        // Its place on the page tells controls apart.
        const { x, y } = element.getBoundingClientRect();
        return { name: `${element.tagName} ${x} ${y}`, outline: `${outlineStyle} ${outlineWidth}` };
      });
      expect(outline, name).toBe("solid 2px");
      reached.add(name);
    }
    expect(reached.size).toBe(count);
  });
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("starts paused, and the camera cuts", async ({ page }) => {
    await page.goto("/?dataset=small&date=2026-03-10&follow=off");
    await galaxyPicture(page);
    await expect(button(page, "Play")).toBeVisible();
    const date = await shownDate(page);

    await page.keyboard.press("ArrowRight");
    // Long enough for labels to appear, but much shorter than a flight.
    await page.waitForTimeout(settings.labels.fadeSeconds * 1000 + 200);
    const cut = await nextPicture(page);
    await page.waitForTimeout(settings.camera.flightSeconds * 1000 + 300);
    expect((await nextPicture(page)).equals(cut)).toBe(true);
    expect(await shownDate(page)).toBe(date);
  });
});

for (const [width, height] of [[320, 568], [390, 844], [667, 375]] as const) {
  test.describe(`on a ${width} by ${height} phone`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test("controls fit, are big enough to touch, and don't cover each other", async ({ page }) => {
      await page.goto("/?dataset=small&date=2026-03-10&ship=ada");
      await expect(button(page, "Play")).toBeVisible();

      const controls = page.locator("button, select, summary, a, input[type=range], label:has(input)");
      for (const control of await controls.filter({ visible: true }).all()) {
        const box = await control.boundingBox();
        const name = await control.evaluate((element) => element.outerHTML.slice(0, 80));
        if (!box) throw new Error(`${name} has no box`);
        expect(box.height, name).toBeGreaterThanOrEqual(44);
        expect(box.width, name).toBeGreaterThanOrEqual(24);
        expect(box.x, name).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, name).toBeLessThanOrEqual(width);
        expect(box.y + box.height, name).toBeLessThanOrEqual(height);
      }

      const edges = async (selector: string) => {
        const box = await page.locator(selector).boundingBox();
        if (!box) throw new Error(`${selector} isn't shown`);
        return { top: box.y, bottom: box.y + box.height };
      };
      const [top, reading, timeline] = [await edges(".focus"), await edges(".reading"), await edges(".timeline")];
      expect(top.bottom).toBeLessThanOrEqual(reading.top);
      expect(reading.bottom).toBeLessThanOrEqual(timeline.top);

      await page.locator(".options > summary").tap();
      await page.getByLabel("Dataset").selectOption("typical");
      await expect.poll(() => new URL(page.url()).searchParams.get("dataset")).toBe("typical");
    });
  });
}
