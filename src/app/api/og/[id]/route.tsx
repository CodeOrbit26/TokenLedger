import { ImageResponse } from "next/og";
import { brandConfig } from "@/config/brand";
import { fetchPublicReport } from "@/server/report-service";

export const runtime = "nodejs";

function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  let currentMonthlyUsd = 0;
  let optimizedMonthlyUsd = 0;
  let annualSavings = "$0";
  let monthlySavings = "$0";
  let savingsPct = 0;
  let lineCountLabel = "Deterministic LLM Cost Audit";

  try {
    const report = await fetchPublicReport(id);
    currentMonthlyUsd = report.currentMonthlyUsd;
    optimizedMonthlyUsd = report.optimizedMonthlyUsd;
    monthlySavings = `${formatMoney(report.monthlySavingsUsd)}/mo`;
    annualSavings = `${formatMoney(report.annualSavingsUsd)}/yr`;
    savingsPct = Math.round(report.savingsPercentage);
    lineCountLabel = `${report.lines.length} workload ${report.lines.length === 1 ? "line" : "lines"}`;
  } catch {
    lineCountLabel = "Deterministic LLM Cost Audit";
  }

  const barRatio =
    currentMonthlyUsd > 0
      ? Math.max(8, Math.min(100, Math.round((optimizedMonthlyUsd / currentMonthlyUsd) * 100)))
      : 100;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          padding: "52px 64px",
          color: "#0b1526",
          fontFamily: "system-ui, sans-serif",
          border: "1px solid #e2e8f0",
        }}
      >
        {/* Top Branding Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#0b1526",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#2dd4bf",
                fontWeight: 700,
                fontSize: "18px",
              }}
            >
              TL
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "22px", fontWeight: 700 }}>
                {brandConfig.appName}
              </span>
              <span style={{ fontSize: "14px", color: "#64748b" }}>
                {brandConfig.productTitle} · {brandConfig.ownerName}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                display: "flex",
                fontSize: "15px",
                fontWeight: 600,
                color: "#0f766e",
                backgroundColor: "#f0fdfa",
                border: "1px solid #99f6e4",
                padding: "8px 16px",
                borderRadius: "9999px",
              }}
            >
              {lineCountLabel}
            </div>
            {savingsPct > 0 ? (
              <div
                style={{
                  display: "flex",
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "#ffffff",
                  backgroundColor: "#059669",
                  padding: "8px 16px",
                  borderRadius: "9999px",
                }}
              >
                -{savingsPct}% spend
              </div>
            ) : null}
          </div>
        </div>

        {/* Hero Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <span
            style={{
              fontSize: "16px",
              fontWeight: 600,
              color: "#0d9488",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Verified Optimization Potential
          </span>
          <span
            style={{
              fontSize: "72px",
              fontWeight: 700,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              color: "#0b1526",
            }}
          >
            Save {annualSavings}
          </span>
          <span style={{ fontSize: "25px", color: "#475569" }}>
            {monthlySavings} reduction via model sizing, prompt caching, batch
            pricing &amp; routing
          </span>
        </div>

        {/* Restrained Analytical Comparison Bars */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "14px",
            padding: "22px 28px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span
              style={{
                width: "190px",
                fontSize: "16px",
                fontWeight: 600,
                color: "#475569",
              }}
            >
              Current Spend
            </span>
            <div
              style={{
                flex: 1,
                height: "24px",
                backgroundColor: "#e2e8f0",
                borderRadius: "6px",
                display: "flex",
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: "24px",
                  backgroundColor: "#0b1526",
                  borderRadius: "6px",
                }}
              />
            </div>
            <span
              style={{
                width: "130px",
                textAlign: "right",
                fontSize: "20px",
                fontWeight: 700,
                color: "#0b1526",
              }}
            >
              {formatMoney(currentMonthlyUsd)}/mo
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span
              style={{
                width: "190px",
                fontSize: "16px",
                fontWeight: 600,
                color: "#0f766e",
              }}
            >
              Optimized Spend
            </span>
            <div
              style={{
                flex: 1,
                height: "24px",
                backgroundColor: "#e2e8f0",
                borderRadius: "6px",
                display: "flex",
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: `${barRatio}%`,
                  height: "24px",
                  backgroundColor: "#0d9488",
                  borderRadius: "6px",
                }}
              />
            </div>
            <span
              style={{
                width: "130px",
                textAlign: "right",
                fontSize: "20px",
                fontWeight: 700,
                color: "#0f766e",
              }}
            >
              {formatMoney(optimizedMonthlyUsd)}/mo
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    },
  );
}
