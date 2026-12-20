import { expect, test, type Page } from "@playwright/test";

function attachRuntimeErrorMonitor(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return { pageErrors, consoleErrors, serverErrors };
}

test.describe("TokenLedger end-to-end flows, multi-step wizard, results dashboard, and responsive checks", () => {
  test("landing page renders key sections, interactive tabs/filters/FAQ, and zero overflow or console errors", async ({
    page,
  }) => {
    const monitor = attachRuntimeErrorMonitor(page);

    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /Know what your LLMs actually cost/i,
      }),
    ).toBeVisible();

    // Verify zero visible Sign in / Login links on public pages
    await expect(page.getByRole("link", { name: /^Sign in$/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Login$/i })).toHaveCount(0);

    // Verify minimal landing page has zero fake demo claims and interactive real rate calculator
    await expect(page.getByText(/ILLUSTRATIVE EXAMPLE/i)).toHaveCount(0);
    await expect(page.getByTestId("quick-calc-total")).toContainText("$");
    await page.getByLabel("Monthly requests", { exact: true }).fill("20000");
    await expect(page.getByTestId("quick-calc-total")).toContainText("$");
    // Exercise live slider sync
    await page.getByRole("slider", { name: "Monthly requests slider" }).fill("50000");
    await expect(page.getByLabel("Monthly requests", { exact: true })).toHaveValue("50000");

    // Verify /catalog Model Catalog, Search, Compare & Provenance tabs
    await page.goto("/catalog");
    await expect(
      page.getByRole("heading", {
        name: /^Model catalog$/i,
      }),
    ).toBeVisible();
    const compareButtons = page.getByRole("button", { name: /^Compare$/i });
    await compareButtons.nth(0).click();
    await compareButtons.nth(1).click();
    await expect(
      page.getByText(/Side-by-Side Model Comparison \(2\/3 selected\)/i),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Sources & Provenance/i }).click();
    await expect(page.getByText("Re-verified 2026-12-19").first()).toBeVisible();
    await page.getByRole("tab", { name: /Price Change Log/i }).click();
    await expect(page.getByText("snap_2026_12_20_v1").first()).toBeVisible();

    await page.goto("/");

    // Verify Provider filter & sort toggles
    await page.getByLabel("Sort providers").selectOption("lowest_rate");
    const openWeightBtn = page.getByRole("button", { name: "Open-weight" });
    await openWeightBtn.click();
    await expect(openWeightBtn).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.locator("#providers").getByRole("cell", { name: "DeepSeek", exact: true }),
    ).toBeVisible();

    // Verify FAQ accordion toggle
    await page
      .getByText(/How is this different from typical LLM cost calculators/i)
      .click();
    await expect(
      page.getByText(/Most calculators sum overlapping discount percentages/i),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page
      .getByRole("link", { name: /Analyze workload/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/analyze/);

    expect(monitor.pageErrors).toEqual([]);
    expect(monitor.consoleErrors).toEqual([]);
    expect(monitor.serverErrors).toEqual([]);
  });

  test("multi-step wizard, results 5-KPI dashboard, recalculation, share dialog, assumptions, lead capture, and public report work end-to-end", async ({
    page,
    request,
  }) => {
    const monitor = attachRuntimeErrorMonitor(page);

    await page.goto("/analyze");

    // Step 1 ("1 of 5"): Single-step isolation & validation gate
    await expect(page.getByTestId("step-counter")).toHaveText("1 of 5");
    await expect(
      page.getByRole("heading", { name: /Select providers & current models/i }),
    ).toBeHidden();
    await expect(
      page.getByRole("heading", { name: /Configure workloads/i }),
    ).toBeHidden();

    const intakeInput = page.getByLabel(/Workload description/i);
    await expect(intakeInput).toHaveValue("");
    await expect(page.getByTestId("intake-char-counter")).toHaveText("0/2000");

    // Verify <12 char input blocks continuing with inline error
    await intakeInput.fill("too short");
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await expect(page.getByText(/Enter at least 12 characters/i)).toBeVisible();
    await expect(page.getByTestId("step-counter")).toHaveText("1 of 5");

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

    // Verify honest AI status notice & personal Gemini key recovery when GEMINI_API_KEY is unset
    await expect(
      page.getByText(/Live AI extraction is unavailable/i),
    ).toBeVisible();
    const usePersonalKeyBtn = page.getByRole("button", {
      name: /Use your own Gemini API key/i,
    });
    await expect(usePersonalKeyBtn).toBeVisible();
    await usePersonalKeyBtn.click();
    await expect(
      page.getByRole("heading", { name: /Personal Gemini API Key/i }),
    ).toBeVisible();

    // Verify personal key is sent via x-gemini-api-key header, cleared immediately, and never persisted in storage
    let capturedHeader: string | undefined;
    await page.route("**/api/intake/parse", async (route) => {
      capturedHeader = route.request().headers()["x-gemini-api-key"];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          fallback: true,
          fallbackReason: "INVALID_KEY",
          usedPersonalKey: true,
          message:
            "Your personal Gemini API key was rejected by Google. It has been discarded — re-enter a valid key or continue manually.",
        }),
      });
    });
    const keySentinel = "AIzaPlaywrightZeroPersistTestKey12345";
    const keyInput = page.getByLabel(/Temporary Gemini API key/i);
    await keyInput.fill(keySentinel);
    await page.getByRole("button", { name: /Use key for one extraction/i }).click();
    await expect(keyInput).toHaveValue("");
    await expect(page.getByText(/Invalid personal Gemini API key/i)).toBeVisible();
    expect(capturedHeader).toBe(keySentinel);
    const persistedCheck = await page.evaluate((sentinel) => {
      return (
        JSON.stringify(window.localStorage).includes(sentinel) ||
        JSON.stringify(window.sessionStorage).includes(sentinel) ||
        document.cookie.includes(sentinel) ||
        window.location.href.includes(sentinel) ||
        document.body.innerText.includes(sentinel)
      );
    }, keySentinel);
    expect(persistedCheck).toBe(false);
    await page.unroute("**/api/intake/parse");

    // Step 2 ("2 of 5"): Provider & Model selection + capability filtering
    await page.getByRole("button", { name: /Continue manually/i }).click();
    await expect(page.getByTestId("step-counter")).toHaveText("2 of 5");
    await page.getByRole("radio", { name: /Anthropic/i }).click();
    await page.getByRole("button", { name: "Mid-tier", exact: true }).click();
    await page.getByRole("radio", { name: /Claude Sonnet 5.5/i }).click();

    // Step 3 ("3 of 5"): Starts genuinely empty — zero silent defaults or pre-filled fake caching
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await expect(page.getByTestId("step-counter")).toHaveText("3 of 5");

    await expect(page.getByLabel("Workload name").first()).toHaveValue("");
    await expect(page.getByLabel("Monthly requests").first()).toHaveValue("");
    await expect(page.getByLabel("Avg input tokens / req").first()).toHaveValue("");
    await expect(page.getByLabel("Avg output tokens / req").first()).toHaveValue("");
    await expect(page.getByLabel("Repeated prefix share (%)").first()).toHaveValue("");
    await expect(page.getByLabel("24h batch-eligible (%)").first()).toHaveValue("");

    // Clicking Continue with empty fields shows validation error without advancing
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await expect(page.getByText(/Complete all highlighted required fields/i)).toBeVisible();
    await expect(page.getByTestId("step-counter")).toHaveText("3 of 5");

    await page.getByLabel("Workload name").first().fill("Support Copilot");
    await page.getByLabel("Monthly requests").first().fill("35000");
    await page.getByLabel("Avg input tokens / req").first().fill("1800");
    await page.getByLabel("Avg output tokens / req").first().fill("400");

    // Est. baseline renders strictly after valid numbers exist
    await expect(page.getByText(/Est\. baseline/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Add workload line/i }).click();
    await expect(page.getByTestId("workload-line-1")).toBeVisible();

    await page.getByLabel("Workload name").nth(1).fill("Ticket Classifier");
    await page.getByLabel("Monthly requests").nth(1).fill("120000");
    await page.getByLabel("Avg input tokens / req").nth(1).fill("600");
    await page.getByLabel("Avg output tokens / req").nth(1).fill("90");

    await page.getByRole("button", { name: /Duplicate workload 1/i }).click();
    await expect(page.getByTestId("workload-line-2")).toBeVisible();

    await page.getByRole("button", { name: /Collapse workload 1/i }).click();
    await page.getByRole("button", { name: /Expand workload 1/i }).click();

    // Reload persistence check preserves step and entered workload lines
    await page.reload();
    await expect(page.getByTestId("step-counter")).toHaveText("3 of 5");
    await expect(page.getByTestId("workload-line-2")).toBeVisible();
    await expect(page.getByLabel("Workload name").first()).toHaveValue(
      "Support Copilot",
    );
    await expect(page.getByLabel("Monthly requests").first()).toHaveValue(
      "35000",
    );

    // Step 4 ("4 of 5"): Transparent Review (0% none assumed), section edit & confirmation gate
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await expect(page.getByTestId("step-counter")).toHaveText("4 of 5");
    await expect(page.getByText(/0% \(none assumed\)/i).first()).toBeVisible();

    // Verify Back navigation preserves all inputs seamlessly
    await page.getByRole("button", { name: /^Back$/i }).click();
    await expect(page.getByTestId("step-counter")).toHaveText("3 of 5");
    await expect(page.getByLabel("Monthly requests").first()).toHaveValue(
      "35000",
    );
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await expect(page.getByTestId("step-counter")).toHaveText("4 of 5");

    const step4Continue = page.getByRole("button", { name: /^Continue$/i });
    await expect(step4Continue).toBeDisabled();

    await page.getByLabel(/I confirm these workload values/i).check();
    await expect(step4Continue).toBeEnabled();
    await step4Continue.click();

    // Step 5 ("5 of 5"): Calculate report & verify 5 KPI cards on /results/[id]
    await expect(page.getByTestId("step-counter")).toHaveText("5 of 5");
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

    // Verify chart view tabs, expanded workload inputs, and unit metrics
    await expect(page.getByText("Est. Cost Per Request")).toBeVisible();
    await expect(page.getByText("Monthly Token Volume")).toBeVisible();
    await page.getByRole("tab", { name: "Incremental Levers" }).click();
    await page.getByRole("tab", { name: "Spend Trajectory" }).click();
    await page.getByRole("tab", { name: "Split View" }).click();

    // Line 0 starts expanded — verify confirmed input parameters render visibly inside breakdown details
    await expect(
      page.locator("p:visible", { hasText: "35,000 req" }).first(),
    ).toBeVisible();

    // Expand assumptions & confidence panel
    await page.getByRole("button", { name: /Expand assumptions/i }).click();
    await expect(page.getByText(/1\. Verified pricing/i)).toBeVisible();
    await expect(page.getByText(/4\. Optimization assumptions/i)).toBeVisible();

    // Verify Recalculate generates a fresh verified snapshot without losing inputs
    const firstReportUrl = page.url();
    await page.getByRole("button", { name: /^Recalculate$/i }).click();
    await expect(page).not.toHaveURL(firstReportUrl, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/results\/rep_/);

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
    await expect(
      page.getByText(/Preferences saved \(email delivery not configured\)/i),
    ).toBeVisible();

    // Navigate to public shareable report and verify PII is never exposed
    await page.getByRole("link", { name: /View public URL/i }).click();
    await expect(page).toHaveURL(/\/report\/rep_/);
    await expect(
      page.getByText(/Public Shareable Report \(PII stripped\)/i),
    ).toBeVisible();
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toContain("cto@acme-test.example");
    expect(bodyText).not.toContain("Acme Secret Labs");

    // Go back to private results page, revoke the share link, and confirm public URL shows revoked notice
    const publicUrl = page.url();
    const revokedId = publicUrl.split("/report/")[1]!;
    await page.goto(`/results/${revokedId}`);
    await page.getByRole("button", { name: /Share report/i }).click();
    await page.getByRole("button", { name: /Revoke link/i }).click();
    await expect(page.getByText("Revoked", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Close dialog/i }).click();

    await page.goto(`/report/${revokedId}`);
    await expect(
      page.getByText(/Shared report link is no longer active/i),
    ).toBeVisible();

    const apiRevokedRes = await request.get(`/api/reports/${revokedId}`);
    expect(apiRevokedRes.status()).toBe(410);

    expect(monitor.pageErrors).toEqual([]);
    expect(monitor.consoleErrors).toEqual([]);
    expect(monitor.serverErrors).toEqual([]);
  });

  test("responsive layouts (1440/1280/1024/768/390/360), edit workload round-trip, task filtering, OG metadata, and PNG resolve cleanly", async ({
    page,
    request,
  }) => {
    const monitor = attachRuntimeErrorMonitor(page);

    const viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const path of [
        "/",
        "/analyze",
        "/results/demo-support-saas",
        "/report/demo-support-saas",
        "/settings",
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
        expect(overflow, `Overflow detected on ${path} at ${vp.width}x${vp.height}`).toBe(
          false,
        );
      }
    }

    // Verify task category filter and Edit workload round-trip from demo report
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/results/demo-support-saas");
    const classFilter = page.getByRole("button", {
      name: "Classification / Extraction",
    });
    await classFilter.click();
    await expect(classFilter).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText(/Nightly Ticket Tagging & Extraction/i).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: /Edit workload/i }).click();
    await expect(page).toHaveURL(/\/analyze/);
    await expect(page.getByTestId("workload-line-0")).toContainText(
      "Customer Support Copilot",
    );

    // Verify Reset clears edited draft back to Step 1 and CSV/Billing importer opens cleanly
    await page.getByRole("button", { name: /^Reset$/i }).click();
    await expect(page.getByTestId("step-counter")).toHaveText("1 of 5");
    const importerToggle = page.getByRole("button", {
      name: /Or import CSV, JSON, billing export, or read-only usage API/i,
    });
    await expect(importerToggle).toBeVisible();
    await importerToggle.click();
    await page.getByRole("button", { name: /Load sample CSV/i }).click();
    await page
      .getByRole("button", { name: /Import into workload builder/i })
      .click();
    await expect(page.getByTestId("step-counter")).toHaveText("3 of 5");
    await expect(page.getByTestId("workload-line-0")).toContainText("Support Chat");

    // Verify /login redirects anonymously to /analyze and /settings requires no login
    await page.goto("/login");
    await expect(page).toHaveURL(/\/analyze/);
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: /Personal Gemini API Key/i }),
    ).toBeVisible();
    await expect(page.getByText(/Sign In Required/i)).toHaveCount(0);

    // Verify visible theme toggle switches .dark class on <html> cleanly
    const themeToggleBtn = page
      .locator('button[aria-label*="Switch to" i]:visible')
      .first();
    const hadDarkBefore = await page
      .locator("html")
      .evaluate((el) => el.classList.contains("dark"));
    await themeToggleBtn.click();
    const hasDarkAfter = await page
      .locator("html")
      .evaluate((el) => el.classList.contains("dark"));
    expect(hasDarkAfter).toBe(!hadDarkBefore);

    // Verify export CSV endpoint, health probe & OG card image cleanly
    const csvExport = await request.get(
      "/api/reports/demo-support-saas/export?format=csv",
    );
    expect(csvExport.status()).toBe(200);
    expect(csvExport.headers()["content-type"]).toContain("text/csv");

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);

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

    expect(monitor.pageErrors).toEqual([]);
    expect(monitor.consoleErrors).toEqual([]);
    expect(monitor.serverErrors).toEqual([]);
  });
});
