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

  let currentMonthly = "$0";
  let optimizedMonthly = "$0";
  let annualSavings = "$0";
  let monthlySavings = "$0";
  let lineCountLabel = "Workload Report";

  try {
    const report = await fetchPublicReport(id);
    currentMonthly = `${formatMoney(report.currentMonthlyUsd)}/mo`;
    optimizedMonthly = `${formatMoney(report.optimizedMonthlyUsd)}/mo`;
    monthlySavings = `${formatMoney(report.monthlySavingsUsd)}/mo`;
    annualSavings = `${formatMoney(report.annualSavingsUsd)}/yr`;
    lineCountLabel = `${report.lines.length} workload ${report.lines.length === 1 ? "line" : "lines"} analyzed`;
  } catch {
    lineCountLabel = "Deterministic LLM Cost Audit";
  }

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
          padding: "56px 64px",
          color: "#0b1526",
          fontFamily: "system-ui, sans-serif",
          border: "1px solid #e2e8f0",
        }}
      >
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
                width: "36px",
                height: "36px",
                borderRadius: "8px",
                backgroundColor: "#0d9488",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#ffffff",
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
          <div
            style={{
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
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <span
            style={{
              fontSize: "18px",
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
              fontSize: "76px",
              fontWeight: 700,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              color: "#0b1526",
            }}
          >
            Save {annualSavings}
          </span>
          <span style={{ fontSize: "26px", color: "#475569" }}>
            {monthlySavings} reduced via model right-sizing, prompt caching,
            batch pricing &amp; routing
          </span>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            borderTop: "1px solid #e2e8f0",
            paddingTop: "28px",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "20px 24px",
            }}
          >
            <span style={{ fontSize: "15px", color: "#64748b" }}>
              Current Monthly Spend
            </span>
            <span style={{ fontSize: "34px", fontWeight: 700 }}>
              {currentMonthly}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#f0fdfa",
              border: "1px solid #99f6e4",
              borderRadius: "12px",
              padding: "20px 24px",
            }}
          >
            <span style={{ fontSize: "15px", color: "#0f766e" }}>
              Optimized Monthly Spend
            </span>
            <span
              style={{ fontSize: "34px", fontWeight: 700, color: "#0f766e" }}
            >
              {optimizedMonthly}
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
