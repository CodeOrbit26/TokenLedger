import { expect, test } from "@playwright/test";

test.describe("TokenLedger end-to-end flows and responsive checks", () => {
  test("landing page renders key sections without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Stop paying frontier prices for routine LLM traffic/i,
      }),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page
      .getByRole("link", { name: /Analyze your LLM costs/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/analyze/);
  });

  test("manual workload submission generates deterministic results and public report URL", async ({
    page,
  }) => {
    await page.goto("/analyze");
    await page
      .getByRole("button", { name: /Support Bot \+ Nightly Tagging/i })
      .click();

    await page
      .getByRole("button", { name: /Calculate Optimization Report/i })
      .click();

    await expect(page).toHaveURL(/\/results\/rep_/);
    await expect(
      page.getByText(/Current Monthly Spend/i).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/Optimized Monthly Spend/i).first(),
    ).toBeVisible();

    await page.getByRole("link", { name: /View public URL/i }).click();
    await expect(page).toHaveURL(/\/report\/rep_/);
    await expect(
      page.getByText(/Public Shareable Report \(PII stripped\)/i),
    ).toBeVisible();
  });

  test("static trust pages, demo report, tablet layout, and OG image resolve cleanly", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    for (const path of [
      "/analyze",
      "/results/demo-support-saas",
      "/report/demo-support-saas",
      "/privacy",
      "/terms",
    ]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    const ogResponse = await request.get("/api/og/demo-support-saas");
    expect(ogResponse.status()).toBe(200);
    expect(ogResponse.headers()["content-type"]).toContain("image/png");
  });
});
