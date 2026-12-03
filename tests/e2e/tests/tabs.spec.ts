import { spawnSync } from "node:child_process";
import { copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test as base, expect, type Page } from "@playwright/test";
import { cli, cellById, repo, startReverb, stopReverb, tempFolder } from "./reverb";

const stdout = (page: Page, text: string) => page.locator("pre.stream", { hasText: text });

const notebook = join(repo, "tests", "e2e", "notebooks", "tabs.cs");

/** Starts `reverb edit` on a copy of the tabs notebook and opens it. */
const editing = base.extend<{ file: string }>({
  file: [
    async ({ page }, use) => {
      const file = join(tempFolder(), "tabs.cs");
      copyFileSync(notebook, file);
      const { reverb, process } = await startReverb("edit", file);
      try {
        await page.goto(reverb.url);
        await use(file);
      } finally {
        await stopReverb(process);
      }
    },
    { auto: true },
  ],
});

editing("a cell with a tab starts it, and the editor shows one tab at a time", async ({ page, file }) => {
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveText(["First", "Second tab"]);
  await expect(page.getByRole("tab", { name: "First" })).toHaveAttribute("aria-selected", "true");

  // Cells above the first tab show on every tab.
  await expect(cellById(page, "shared")).toBeVisible();
  await expect(cellById(page, "first-code")).toBeVisible();
  await expect(cellById(page, "second-code")).toHaveCount(0);

  await page.getByRole("tab", { name: "Second tab" }).click();
  await expect(cellById(page, "second-code")).toBeVisible();
  await expect(cellById(page, "first-code")).toHaveCount(0);
  await expect(cellById(page, "shared")).toBeVisible();
  await expect(page).toHaveURL(/#tab=Second%20tab$/);

  // A cell added at the end goes into the open tab.
  await page.getByRole("button", { name: "+ Code cell" }).click();
  await page.keyboard.type('Console.WriteLine("added");');
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.locator("section.cell", { hasText: 'Console.WriteLine("added");' })).toBeVisible();
  await page.getByRole("tab", { name: "First" }).click();
  await expect(page.locator("section.cell", { hasText: 'Console.WriteLine("added");' })).toHaveCount(0);
  await expect.poll(() => readFileSync(file, "utf8")).toMatch(/second \{greeting\}"\);\n\n\/\/ %% id=\w+\nConsole\.WriteLine\("added"\);/);

  // The tab stays open across a reload.
  await page.getByRole("tab", { name: "Second tab" }).click();
  await page.reload();
  await expect(page.getByRole("tab", { name: "Second tab" })).toHaveAttribute("aria-selected", "true");
});

base("an exported page has the same tabs", async ({ page }) => {
  base.setTimeout(120_000);
  await page.route(/^https?:/, (route) => route.abort());
  const dir = tempFolder();
  const file = join(dir, "tabs.cs");
  copyFileSync(notebook, file);
  const r = spawnSync("dotnet", [cli, "export", file, "--html"], { cwd: dir, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`export failed (${r.status}):\n${r.stdout}\n${r.stderr}`);
  await page.goto(pathToFileURL(join(dir, "tabs.html")).href);

  await expect(stdout(page, "shared output")).toBeVisible();
  await expect(stdout(page, "first hello")).toBeVisible();
  await expect(stdout(page, "second hello")).toHaveCount(0);
  await page.getByRole("tab", { name: "First" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(stdout(page, "second hello")).toBeVisible();
  await expect(stdout(page, "first hello")).toHaveCount(0);
});
