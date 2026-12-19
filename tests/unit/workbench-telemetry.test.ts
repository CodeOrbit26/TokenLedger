import { describe, expect, it } from "vitest";
import {
  buildProviderCoverageMatrix,
  computeDraftTelemetry,
  formatAxisUsd,
  formatCostPerRequest,
} from "@/lib/reports/summary-helpers";
import { PROVIDER_VALUES } from "@/lib/schemas/workload-constants";

describe("Workbench Telemetry, Provider Coverage Matrix & Currency Formatting", () => {
  it("computes live baseline telemetry accurately across valid workload lines while ignoring incomplete lines", () => {
    const telemetry = computeDraftTelemetry(
      [
        {
          modelSlug: "gpt-4o", // $2.50 in / $10.00 out per 1M
          monthlyRequests: 40_000,
          avgInputTokens: 2_500, // 100M input = $250
          avgOutputTokens: 500, // 20M output = $200
        },
        {
          modelSlug: "gpt-4o-mini",
          monthlyRequests: null,
          avgInputTokens: 500,
          avgOutputTokens: 100,
        },
      ],
      [true, false],
    );

    expect(telemetry.totalRequests).toBe(40_000);
    expect(telemetry.totalInputTokens).toBe(100_000_000);
    expect(telemetry.totalOutputTokens).toBe(20_000_000);
    expect(telemetry.totalTokens).toBe(120_000_000);
    expect(telemetry.baselineUsd).toBeCloseTo(450, 4);
    expect(telemetry.per1kUsd).toBeCloseTo(11.25, 4);
  });

  it("handles zero valid lines cleanly without NaN or negative numbers", () => {
    const telemetry = computeDraftTelemetry([
      {
        modelSlug: "gpt-4o",
        monthlyRequests: 0,
        avgInputTokens: 500,
        avgOutputTokens: 100,
      },
    ]);

    expect(telemetry.baselineUsd).toBe(0);
    expect(telemetry.totalRequests).toBe(0);
    expect(telemetry.totalTokens).toBe(0);
    expect(telemetry.per1kUsd).toBe(0);
  });

  it("applies regional multipliers in draft telemetry consistently with engine baseline calculation", () => {
    const globalTelemetry = computeDraftTelemetry([
      {
        modelSlug: "gpt-4o",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        region: "global",
      },
    ]);
    const usTelemetry = computeDraftTelemetry([
      {
        modelSlug: "gpt-4o",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        region: "us",
      },
    ]);
    // OpenAI applies 1.1x US residency multiplier
    expect(globalTelemetry.baselineUsd).toBeCloseTo(250, 4);
    expect(usTelemetry.baselineUsd).toBeCloseTo(275, 4);
  });

  it("builds the verified 6-provider matrix with authentic pricing bounds", () => {
    const matrix = buildProviderCoverageMatrix();

    expect(matrix).toHaveLength(PROVIDER_VALUES.length);
    for (const row of matrix) {
      expect(row.flagshipName.length).toBeGreaterThan(0);
      expect(row.midTierName.length).toBeGreaterThan(0);
      expect(row.smallestName.length).toBeGreaterThan(0);
      expect(row.minInputUsd).toBeGreaterThan(0);
      expect(row.maxOutputUsd).toBeGreaterThanOrEqual(row.minInputUsd);
      expect(row.maxContextTokens).toBeGreaterThanOrEqual(32_000);
    }

    const groqRow = matrix.find((m) => m.provider === "groq");
    expect(groqRow?.isOpenWeight).toBe(true);
    expect(groqRow?.supportsCaching).toBe(false);
    expect(groqRow?.supportsBatch).toBe(false);
  });

  it("formats cost per request and chart axis USD without losing low-spend resolution", () => {
    expect(formatCostPerRequest(450, 0)).toBe("—");
    expect(formatCostPerRequest(1.2, 60_000)).toBe("$0.00002");
    expect(formatCostPerRequest(300, 40_000)).toBe("$0.0075");
    expect(formatCostPerRequest(500, 10_000)).toBe("$0.050");

    expect(formatAxisUsd(0)).toBe("$0");
    expect(formatAxisUsd(0.45)).toBe("$0.45");
    expect(formatAxisUsd(2.5)).toBe("$2.5");
    expect(formatAxisUsd(248.8)).toBe("$249");
    expect(formatAxisUsd(2450)).toBe("$2,450");
  });
});
