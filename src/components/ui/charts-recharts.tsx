"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatAxisUsd } from "@/lib/reports/summary-helpers";
import { formatUsd } from "@/lib/utils";

export interface LeverChartDatum {
  name: string;
  savingsUsd: number;
  fill: string;
}

export interface SpendComparisonDatum {
  stage: string;
  monthlyUsd: number;
  fill: string;
}

function formatStageAxisLabel(stage: string): string {
  const lower = stage.toLowerCase();
  if (lower.includes("current") || lower.includes("baseline")) {
    return "Baseline";
  }
  if (lower.includes("optimized")) {
    return "Optimized";
  }
  if (lower.includes("meterline") || lower.includes("committed")) {
    return "Committed";
  }
  return stage;
}

export function LeverContributionChartImpl({
  data,
}: {
  data: LeverChartDatum[];
}) {
  const totalSavings = data.reduce((sum, item) => sum + item.savingsUsd, 0);

  if (totalSavings <= 0.01) {
    return (
      <div className="flex h-[260px] w-full flex-col items-center justify-center rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-6 text-center">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          No additional incremental savings detected
        </p>
        <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
          Your selected models already sit near the efficiency boundary under
          these quality and context constraints.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className="h-[230px] w-full min-w-0"
        role="img"
        aria-label="Incremental savings by optimization lever"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 20, left: 12, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="2 3"
              horizontal={false}
              stroke="var(--border-default)"
            />
            <XAxis
              type="number"
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              tickFormatter={(val: number) => formatAxisUsd(val)}
              axisLine={{ stroke: "var(--border-strong)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={126}
              tick={{ fontSize: 11, fill: "var(--text-primary)", fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--bg-surface-subtle)" }}
              formatter={(value) => [
                `${formatUsd(Number(value ?? 0), 2)}/mo`,
                "Incremental Savings",
              ]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                borderRadius: "4px",
                fontSize: "12px",
                color: "var(--text-primary)",
              }}
            />
            <Bar
              dataKey="savingsUsd"
              radius={[0, 3, 3, 0]}
              barSize={22}
              isAnimationActive={true}
              animationDuration={520}
              animationEasing="ease-out"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-muted)]">
        {data.map((entry) => (
          <div key={entry.name} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: entry.fill }}
              aria-hidden="true"
            />
            <span>{entry.name}:</span>
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {formatUsd(entry.savingsUsd, 2)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SpendComparisonChartImpl({
  data,
}: {
  data: SpendComparisonDatum[];
}) {
  return (
    <div className="space-y-3">
      <div
        className="h-[230px] w-full min-w-0"
        role="img"
        aria-label="Monthly spend comparison chart"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
          >
            <CartesianGrid
              strokeDasharray="2 3"
              vertical={false}
              stroke="var(--border-default)"
            />
            <XAxis
              dataKey="stage"
              interval={0}
              tickFormatter={formatStageAxisLabel}
              tick={{ fontSize: 11, fill: "var(--text-primary)", fontWeight: 500 }}
              axisLine={{ stroke: "var(--border-strong)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              tickFormatter={(val: number) => formatAxisUsd(val)}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "var(--bg-surface-subtle)" }}
              formatter={(value) => [
                `${formatUsd(Number(value ?? 0), 2)}/mo`,
                "Monthly Spend",
              ]}
              contentStyle={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                borderRadius: "4px",
                fontSize: "12px",
                color: "var(--text-primary)",
              }}
            />
            <Bar
              dataKey="monthlyUsd"
              radius={[3, 3, 0, 0]}
              barSize={44}
              isAnimationActive={true}
              animationDuration={520}
              animationEasing="ease-out"
            >
              {data.map((entry) => (
                <Cell key={entry.stage} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-muted)]">
        {data.map((entry) => (
          <div key={entry.stage} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: entry.fill }}
              aria-hidden="true"
            />
            <span>{entry.stage}:</span>
            <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
              {formatUsd(entry.monthlyUsd, 2)}/mo
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
