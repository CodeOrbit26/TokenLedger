# Unit Economics (`UNIT_ECONOMICS.md`)

> **Disclosure:** Meterline is a fictional company created for this assignment. Every contract value, margin percentage, CAC estimate, and conversion rate below is an explicit **modeling assumption** shown with transparent math.

## Customer Value & Gross Margin Assumptions

- **Target customer baseline spend:** Assume the average qualified customer who clears the `$1,000/month` savings band spends `$15,000/month` pre-optimization and **`$8,000/month`** (`$96,000/year`) in post-optimization API spend routed through Meterline committed capacity.
- **Meterline revenue & gross margin assumption:** Assume Meterline's wholesale committed commitments plus routing gateway retain an **18% net gross margin** on routed customer spend (while still passing a 20% discount vs. public list rates to the customer).
- **Annual gross profit per customer:** `$96,000/year × 18% = $17,280/year` (`$1,440/month`).
- **Lifetime Value (LTV) assumption:** With **8% annual logo churn** (12.5-year theoretical lifetime, conservatively capped at a **3-year commercial horizon** for AI infra), `LTV = $17,280 × 3 = $51,840` gross profit per customer.

## Customer Acquisition Cost (CAC) by GTM Channel

Even with $0 paid ad spend, engineering/founder time and tooling carry real opportunity cost (assumed `$100/hour` blended founder/GTM cost):

| GTM Channel | Effort / Cost per 30 Days | Estimated Reports | Paying Customers | Implied CAC |
| --- | --- | --- | --- | --- |
| Technical blog + HN / Slack | 15 hrs (`$1,500`) | 80 | 2 | `$750` |
| Public `/report/[id]` X / LinkedIn loop | 10 hrs (`$1,000`) | 60 | 1.5 | `$667` |
| Direct CTO teardown outreach | 15 hrs (`$1,500`) | 30 | 1.5 | `$1,000` |
| Meterline Gateway Telemetry Triggers | 4 hrs (`$400` marginal) | 120 | 4 | `$100` |

**Blended Year-1 CAC assumption:** **`~$490` per paying customer** (including Resend/Vercel/Gemini intake infra cost of `< $1/month` per 1,000 visitors, capped at `$5/day` on the AI parser).

## Funnel Conversion & Profitability Math

Assume this end-to-end lead-gen funnel on qualified traffic:
- **Completed Report → High-Savings (`>= $1k/mo`) Eligibility:** `25%`
- **Eligible High-Savings Report → Call Booked:** `20%` (`5%` of total completed reports)
- **Call Booked → Paying Meterline Customer:** `25%` (`1.25%` overall report-to-customer conversion)

At **1.25% report-to-customer conversion**:
- Generating 1 customer requires **80 completed reports**.
- With `$400` in marginal organic/infra cost per 80 reports, `CAC ≈ $400` vs. `Year-1 Gross Profit = $17,280` → **Payback period < 1 month** (`0.28 months`) and **LTV:CAC ≈ 105:1** (conservatively **>25:1** even if enterprise sales support adds `$1,500/customer` in onboarding engineering time).

## What Must Be True to Drive $1M ARR in 18 Months

Assuming `$1,000,000` in net Meterline annual recurring gross revenue (`$17,280/year` per customer):
1. **Customers needed:** `$1,000,000 / $17,280 ≈ 58 paying customers` active by Month 18.
2. **Reports needed at 1.25% conversion:** `58 / 0.0125 = 4,640` completed reports over 18 months (**~258 completed reports/month** average, ramping from ~60/month in Month 1 to ~450/month by Month 18).
3. **Public share loop requirement:** Each shared `/report/[id]` link must generate at least a `0.35` viral K-factor among engineering peers/founders so organic visitor growth compounds without paid search ads.
4. **Product accuracy requirement:** Cost recommendations must match real production bills closely enough that `>= 25%` of discovery calls convert rather than stalling over benchmark skepticism.
