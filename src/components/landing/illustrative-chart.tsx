"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LeverContributionChart,
  SpendComparisonChart,
  type LeverChartDatum,
  type SpendComparisonDatum,
} from "@/components/ui/charts";

const ILLUSTRATIVE_SPEND: SpendComparisonDatum[] = [
  { stage: "Current Baseline", monthlyUsd: 2450, fill: "#0b1526" },
  { stage: "Core Optimized", monthlyUsd: 890, fill: "#0d9488" },
  { stage: "With Meterline (-20%)", monthlyUsd: 712, fill: "#059669" },
];

const ILLUSTRATIVE_LEVERS: LeverChartDatum[] = [
  { name: "Model downgrade", savingsUsd: 1090, fill: "#0b1526" },
  { name: "Prompt caching", savingsUsd: 245, fill: "#0d9488" },
  { name: "Batch API (24h)", savingsUsd: 140, fill: "#0f766e" },
  { name: "Complexity routing", savingsUsd: 85, fill: "#059669" },
  { name: "Meterline (-20%)", savingsUsd: 178, fill: "#334155" },
];

export function IllustrativeSavingsSection() {
  return (
    <section
      aria-labelledby="illustrative-heading"
      className="border-t border-slate-200 bg-slate-50/60 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="accent">Illustrative Example</Badge>
            <h2
              id="illustrative-heading"
              className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#0b1526] sm:text-3xl"
            >
              See how stacked levers compound without double-counting
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 leading-relaxed">
              Illustrative scenario for a B2B SaaS running 40k support chats/mo
              and 200k nightly ticket classifications on frontier defaults. Run
              your real workload to generate an exact breakdown.
            </p>
          </div>
          <p className="font-mono text-xs text-slate-500">
            Illustrative · Not actual customer telemetry
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Monthly Spend Trajectory (Illustrative)</CardTitle>
                <Badge variant="emerald">-71% total</Badge>
              </div>
              <CardDescription>
                Baseline API spend vs. deterministic model/caching/batch tuning
                and Meterline committed rates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SpendComparisonChart data={ILLUSTRATIVE_SPEND} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Monthly Savings by Lever (Illustrative)</CardTitle>
                <Badge variant="neutral">Strict sequential order</Badge>
              </div>
              <CardDescription>
                Prompt caching and batch discounts are evaluated strictly on the
                post-downgrade target model.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LeverContributionChart data={ILLUSTRATIVE_LEVERS} />
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
