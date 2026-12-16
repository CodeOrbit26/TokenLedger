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

export function LeverContributionChartImpl({
  data,
}: {
  data: LeverChartDatum[];
}) {
  const totalSavings = data.reduce((sum, item) => sum + item.savingsUsd, 0);

  if (totalSavings <= 0.01) {
    return (
      <div className="flex h-[260px] w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50/60 p-6 text-center">
        <p className="text-sm font-semibold text-[#0b1526]">
          No additional incremental savings detected
        </p>
        <p className="mt-1 max-w-sm text-xs text-slate-600">
          Your current models already sit at the efficiency frontier for your
          task type and quality constraints.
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
              strokeDasharray="3 3"
              horizontal={false}
              stroke="#e2e8f0"
            />
            <XAxis
              type="number"
              tick={{ fontSize: 12, fill: "#475569" }}
              tickFormatter={(val: number) => `$${Math.round(val)}`}
              axisLine={{ stroke: "#e2e8f0" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={132}
              tick={{ fontSize: 12, fill: "#0b1526", fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "#f8fafc" }}
              formatter={(value) => [
                `${formatUsd(Number(value ?? 0), 2)}/mo`,
                "Incremental Savings",
              ]}
              contentStyle={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                fontSize: "12px",
                color: "#0b1526",
              }}
            />
            <Bar
              dataKey="savingsUsd"
              radius={[0, 6, 6, 0]}
              barSize={24}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
        {data.map((entry) => (
          <div key={entry.name} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: entry.fill }}
              aria-hidden="true"
            />
            <span>{entry.name}:</span>
            <span className="font-mono font-semibold text-[#0b1526] tabular-nums">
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
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />
            <XAxis
              dataKey="stage"
              tick={{ fontSize: 12, fill: "#0b1526", fontWeight: 500 }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: "#475569" }}
              tickFormatter={(val: number) => `$${Math.round(val)}`}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "#f8fafc" }}
              formatter={(value) => [
                `${formatUsd(Number(value ?? 0), 2)}/mo`,
                "Monthly Spend",
              ]}
              contentStyle={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                fontSize: "12px",
                color: "#0b1526",
              }}
            />
            <Bar
              dataKey="monthlyUsd"
              radius={[6, 6, 0, 0]}
              barSize={44}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell key={entry.stage} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
        {data.map((entry) => (
          <div key={entry.stage} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: entry.fill }}
              aria-hidden="true"
            />
            <span>{entry.stage}:</span>
            <span className="font-mono font-semibold text-[#0b1526] tabular-nums">
              {formatUsd(entry.monthlyUsd, 2)}/mo
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
