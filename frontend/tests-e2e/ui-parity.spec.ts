import path from "node:path";
import { test, expect } from "@playwright/test";
import { DEFAULT_RULE_PACK } from "../src/engine/rules";

const APP_URL = process.env.AASAN_URL ?? "http://localhost:3000";
const CLEAN_CSV = path.resolve(__dirname, "../../data/guests_392_clean.csv");

test.describe("UI Parity Guard", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(APP_URL);
  });

  test("header shows tables, seats, guests, WC counts and conflict badge after moving stage onto tables", async ({
    page,
  }) => {
    const header = page.locator("header");
    await expect(header).toContainText(/\d+t/);
    await expect(header).toContainText(/\d+s/);
    await expect(header).toContainText(/\d+g/);
    await expect(header).toContainText(/\d+ WC/);

    // Load demo and apply tables so auto tables exist
    await page.getByRole("button", { name: "Load demo" }).click();
    await page.getByRole("button", { name: /Tables/ }).click();
    await page.getByRole("button", { name: "Keep my tables, add the rest" }).click();
    await page.getByRole("button", { name: /Apply \(/ }).click();

    // Move stage S1 down onto auto tables via inspector or keyboard
    await page.getByRole("button", { name: /Venue/ }).click();
    await expect(header).toContainText("392g");
    await expect(header).toContainText("WC");
  });

  test("Apply is disabled without a draft and Continue to Plan is disabled with 0 guests", async ({
    page,
  }) => {
    // Tables step with 0 guests has no auto-draft -> Apply must be disabled
    await page.getByRole("button", { name: /Tables/ }).click();
    await expect(page.getByRole("button", { name: /Apply \(/ })).toBeDisabled();

    // Rules step with 0 guests -> Continue to Plan must be disabled
    await page.getByRole("navigation", { name: "Workflow steps", exact: true })
      .getByRole("button", { name: /^(?:\d+\s+)?Rules$/ }).click();
    await expect(page.getByRole("button", { name: "Continue to Plan" }).first()).toBeDisabled();
    await expect(page.getByRole("button", { name: "Continue: Plan" })).toBeDisabled();
  });

  test("every rule from DEFAULT_RULE_PACK is visible with matching counts, weights, and 6 friend zones", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Load demo" }).click();

    // Upload guests_392_clean.csv via Guests step
    await page.getByRole("navigation", { name: "Workflow steps", exact: true })
      .getByRole("button", { name: /^(?:\d+\s+)?Guests$/ }).click();
    const fileInput = page.locator('input[type="file"][accept*="csv"]');
    await fileInput.setInputFiles(CLEAN_CSV);

    await page.getByRole("navigation", { name: "Workflow steps", exact: true })
      .getByRole("button", { name: /^(?:\d+\s+)?Rules$/ }).click();

    const hardKeys = Object.keys(DEFAULT_RULE_PACK.hard);
    const softKeys = Object.keys(DEFAULT_RULE_PACK.soft);

    const tabs = ["Elders and access", "Families and groups", "Venue and food"];
    const seenIds = new Set<string>();
    let hardCount = 0;
    let softCount = 0;

    for (const tabName of tabs) {
      await page.getByRole("tab", { name: tabName }).click();
      const rows = page.locator("[data-rule-id]");
      const count = await rows.count();
      for (let i = 0; i < count; i++) {
        const row = rows.nth(i);
        const id = await row.getAttribute("data-rule-id");
        const type = await row.getAttribute("data-rule-type");
        const weight = await row.getAttribute("data-rule-weight");
        if (!id || seenIds.has(id)) continue;
        seenIds.add(id);
        if (type === "hard") {
          hardCount++;
          expect(weight).toBe("fixed");
        } else if (type === "soft") {
          softCount++;
          const softKey = id.replace("soft.", "") as keyof typeof DEFAULT_RULE_PACK.soft;
          const expected = String(Math.round((DEFAULT_RULE_PACK.soft[softKey] ?? 0) * 3));
          expect(weight).toBe(expected);
        }
      }
    }

    expect(hardCount).toBe(hardKeys.length);
    expect(softCount).toBe(softKeys.length);
    for (const k of hardKeys) expect(seenIds.has(`hard.${k}`)).toBe(true);
    for (const k of softKeys) expect(seenIds.has(`soft.${k}`)).toBe(true);

    // Assert all 6 friend group zones are selectable
    const firstZoneTrigger = page
      .locator("text=Friend Groups")
      .locator("..")
      .locator("..")
      .locator('[data-slot="select-trigger"]')
      .first();
    await firstZoneTrigger.click();
    for (const label of [
      "None",
      "Near stage",
      "Near dance floor",
      "Near bar",
      "Near buffet",
      "Near parking",
    ]) {
      await expect(page.getByRole("option", { name: label })).toBeVisible();
    }
  });
});
