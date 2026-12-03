import { spawnSync } from "node:child_process";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test, expect, type Page } from "@playwright/test";
import { cli, repo, tempFolder } from "./reverb";

function exportNotebook(name: string): string {
  const dir = tempFolder();
  const file = join(dir, `${name}.cs`);
  copyFileSync(join(repo, "tests", "e2e", "notebooks", `${name}.cs`), file);
  const r = spawnSync("dotnet", [cli, "export", file, "--html"], { cwd: dir, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`export failed (${r.status}):\n${r.stdout}\n${r.stderr}`);
  return pathToFileURL(join(dir, `${name}.html`)).href;
}

const column = (page: Page, n: number) => page.locator(`table.output-table tbody tr td:nth-child(${n})`);

test("a long table sorts by value, searches and pages", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(exportNotebook("table"));

  const table = page.locator("table.output-table");
  await expect(table.locator("th")).toHaveText(["Name", "Amount (EUR)", "Color"]);
  await expect(table.locator("tbody tr")).toHaveCount(25);
  await expect(page.getByText("Page 1 of 3")).toBeVisible();
  await expect(page.getByText("60 rows")).toBeVisible();

  // Numbers sort as numbers, not as text.
  await page.getByRole("button", { name: "Amount (EUR)" }).click();
  await expect(table.locator("th").nth(1)).toHaveAttribute("aria-sort", "ascending");
  await expect(column(page, 2).first()).toHaveText("1");
  await expect(column(page, 2).nth(9)).toHaveText("10");
  await page.getByRole("button", { name: "Amount (EUR)" }).click();
  await expect(column(page, 2).first()).toHaveText("60");

  // Text sorts naturally: Item 2 comes before Item 10.
  await page.getByRole("button", { name: "Name" }).click();
  await expect(column(page, 1).nth(1)).toHaveText("Item 2");

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page.getByLabel("Rows per page").selectOption("100");
  await expect(table.locator("tbody tr")).toHaveCount(60);

  await page.getByLabel("Search the table").fill("red");
  await expect(table.locator("tbody tr")).toHaveCount(20);
  await expect(page.getByText("20 of 60 rows")).toBeVisible();
});
