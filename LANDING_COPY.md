# Landing Page Copy (`LANDING_COPY.md`)

## Hero Headline (8 words — limit: 10 words or fewer)

> **Stop paying frontier prices for routine LLM traffic.**

## Hero Subheadline (22 words — limit: 25 words or fewer)

> **Audit multi-provider workloads in two minutes with deterministic model downgrade, prompt caching, batching, and routing math. Zero login required.**

## Primary CTA

> **Analyze your LLM costs**

---

## Social Proof Block *(MOCKED — Placeholder for Pre-Launch Copy)*

> **[MOCKED SOCIAL PROOF — NOT REAL TESTIMONIALS]**  
> - *"We found $1,840/month in uncached support prompts and nightly GPT-4o classifications in under 90 seconds."* — **Mocked VP Engineering, Series A SaaS**  
> - *"Finally a calculator that doesn't double-count batch discounts on top of a model downgrade."* — **Mocked AI Infra Lead, Seed Startup**

---

## FAQ (5 Questions)

1. **Is my data stored?**  
   Workload configurations and generated optimization reports are stored only so your results and shareable URL continue working. We never ask for your API keys or raw customer prompts, and email/company details are stored strictly separately and stripped from public `/report/[id]` links.

2. **How accurate is this?**  
   All cost math is 100% deterministic TypeScript using published per-1M token rates, cache read/write multipliers, and batch discounts checked on `2026-12-16`. Because real traffic patterns vary, every assumption (like 90% cache hit ratio and 30% simple-turn routing) is stated openly next to the math.

3. **Do I need an account or login to analyze a workload?**  
   No. You can describe your workload in plain English or fill out the multi-line estimator and inspect the full optimization report without entering an email or creating an account.

4. **How do you prevent double-counting overlapping discounts?**  
   Levers execute in a strict pipeline: (1) model downgrade selects the target model first, (2) prompt caching is calculated strictly on that target model's cache pricing, (3) batch discounts apply only to remaining post-cache spend, and (4) routing applies only to remaining primary spend.

5. **What if AI workload extraction fails or hits its limit?**  
   Only the plain-English intake step uses an LLM—strictly validated against a Zod schema with an 8-second timeout, per-IP rate limiting, and a hard $5/day spend guard. If disabled, rate-limited, or timed out, the app immediately hands over to the manual workload workbench.
