import { expect, test } from "@playwright/test";

test.describe("TokenLedger end-to-end flows, multi-step wizard, results dashboard, and responsive checks", () => {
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

  test("multi-step wizard, results 5-KPI dashboard, share dialog, assumptions, lead capture, and public report work end-to-end", async ({
    page,
  }) => {
    await page.goto("/analyze");

    // Step 1: Textarea starts empty (example data is not treated as user input)
    const intakeInput = page.getByLabel(/Workload description/i);
    await expect(intakeInput).toHaveValue("");
    await expect(page.getByTestId("intake-char-counter")).toHaveText("0/2000");

    // Click example prompt, verify char counter updates, and test fallback when AI key is unset
    await page
      .getByRole("button", { name: /Support Bot \+ Nightly Classification/i })
      .click();
    await expect(page.getByTestId("intake-char-counter")).not.toHaveText(
      "0/2000",
    );

    await page
      .getByRole("button", { name: /Extract structured workloads/i })
      .click();
    await expect(page.getByText(/Manual workload entry ready/i)).toBeVisible();

    // Step 2: Provider & Model selection
    await page.getByRole("button", { name: /Continue manually/i }).click();
    await page.getByRole("radio", { name: /Anthropic/i }).click();
    await page.getByRole("radio", { name: /Claude Sonnet 5.5/i }).click();

    // Step 3: Multi-workload operations (edit, add, duplicate, collapse/expand)
    await page
      .getByRole("button", { name: /Continue to workload details/i })
      .click();

    await page.getByLabel("Monthly requests").first().fill("35000");
    await page.getByLabel("Avg input tokens / req").first().fill("1800");
    await page.getByLabel("Avg output tokens / req").first().fill("400");

    await page.getByRole("button", { name: /Add workload line/i }).click();
    await expect(page.getByTestId("workload-line-1")).toBeVisible();

    await page.getByLabel("Monthly requests").nth(1).fill("120000");
    await page.getByLabel("Avg input tokens / req").nth(1).fill("600");
    await page.getByLabel("Avg output tokens / req").nth(1).fill("90");

    await page.getByRole("button", { name: /Duplicate workload 1/i }).click();
    await expect(page.getByTestId("workload-line-2")).toBeVisible();

    await page.getByRole("button", { name: /Collapse workload 1/i }).click();
    await page.getByRole("button", { name: /Expand workload 1/i }).click();

    // Reload persistence check
    await page.reload();
    await expect(page.getByTestId("workload-line-2")).toBeVisible();
    await expect(page.getByLabel("Monthly requests").first()).toHaveValue(
      "35000",
    );

    // Step 4: Review assumptions & required confirmation
    await page
      .getByRole("button", { name: "Review assumptions", exact: true })
      .click();
    const proceedButton = page.getByRole("button", {
      name: /Proceed to cost calculation/i,
    });
    await expect(proceedButton).toBeDisabled();

    await page.getByLabel(/I confirm these workload values/i).check();
    await expect(proceedButton).toBeEnabled();
    await proceedButton.click();

    // Step 5: Calculate report & verify 5 KPI cards on /results/[id]
    await page
      .getByRole("button", { name: /Calculate Optimization Report/i })
      .click();

    await expect(page).toHaveURL(/\/results\/rep_/);
    for (const kpiTitle of [
      "Current Monthly Spend",
      "Optimized Monthly Spend",
      "Monthly Savings",
      "Annual Savings",
      "Savings Percentage",
    ]) {
      await expect(page.getByText(kpiTitle).first()).toBeVisible();
    }

    // Expand assumptions & confidence panel
    await page.getByRole("button", { name: /Expand assumptions/i }).click();
    await expect(page.getByText(/1\. Verified pricing/i)).toBeVisible();
    await expect(page.getByText(/4\. Optimization assumptions/i)).toBeVisible();

    // Open share dialog
    await page.getByRole("button", { name: /Share report/i }).click();
    await expect(
      page.getByRole("heading", { name: /Share sanitized public report/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Close dialog/i }).click();

    // Submit lead capture form (after results)
    await page.getByLabel(/Work or personal email/i).fill("cto@acme-test.example");
    await page.getByLabel(/Company name/i).fill("Acme Secret Labs");
    await page.getByRole("button", { name: /Email me this report/i }).click();
    await expect(page.getByText(/Saved successfully/i)).toBeVisible();

    // Navigate to public shareable report and verify PII is never exposed
    await page.getByRole("link", { name: /View public URL/i }).click();
    await expect(page).toHaveURL(/\/report\/rep_/);
    await expect(
      page.getByText(/Public Shareable Report \(PII stripped\)/i),
    ).toBeVisible();
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("cto@acme-test.example");
    expect(bodyText).not.toContain("Acme Secret Labs");
  });

  test("static trust pages, demo report, OG metadata, tablet layout, and OG PNG resolve cleanly", async ({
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

    await page.goto("/report/demo-support-saas");
    const ogImage = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    const twitterCard = await page
      .locator('meta[name="twitter:card"]')
      .getAttribute("content");
    expect(ogImage).toContain("/api/og/demo-support-saas");
    expect(twitterCard).toBe("summary_large_image");

    const ogResponse = await request.get("/api/og/demo-support-saas");
    expect(ogResponse.status()).toBe(200);
    expect(ogResponse.headers()["content-type"]).toContain("image/png");
  });
});
