# Product Metrics (`METRICS.md`)

## North Star Metric

**Qualified High-Savings Reports Saved per Week** — defined as the weekly count of optimization reports identifying **`>= $1,000/month`** in deterministic savings where the user voluntarily submits a work email to save the report or request a Meterline walkthrough.

**Why this metric (and not DAU):** An LLM cost optimizer is an episodic FinOps diagnostic used 1–4 times per year when API bills spike or new models ship. Optimizing for Daily Active Users would encourage noisy fluff rather than accurate, high-intent lead generation for Meterline's committed-capacity business.

## Three Input Metrics That Drive It

1. **Analyze Start → Report Completion Rate (`reports_created / analyze_sessions_started`):** Measures friction in plain-English intake, missing token guidance, and multi-line editing.
2. **High-Savings Workload Share (`reports >= $1,000/mo / total_reports`):** Measures whether our GTM channels attract engineering teams with genuine production spend rather than hobbyists.
3. **Report → Email Save Conversion (`leads_captured / reports_created`):** Measures whether the results dashboard, benchmark citations, and savings breakdown build enough trust for a skeptical engineer to leave their email.

## What We Instrument First

Every funnel transition writes lightweight rows to `report_events` (without storing PII in analytics events):
1. `ai_intake_parse` & `ai_intake_fallback` (tracks intake latency, retry rate, and fallback causes)
2. `report_created` (records `intakeMode`, `lineCount`, and `savingsBand`)
3. `public_report_shared` / `report_viewed` (measures viral sharing K-factor on `/report/[id]`)
4. `lead_captured` (records `alertOptIn` and `consultationRequested` flags tied to `report_id`)

## Threshold That Makes Us Change Direction

If after **200 completed reports** in the `>= $1,000/month` savings band, **fewer than 8% convert into saved email leads** (or fewer than **2% book a Meterline walkthrough**), we stop scaling top-of-funnel traffic and interview drop-offs immediately—focusing on why engineers distrust the savings numbers or prefer self-serve implementation over Meterline committed capacity.
