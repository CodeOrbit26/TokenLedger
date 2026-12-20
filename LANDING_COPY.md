# Landing Page Copy (`LANDING_COPY.md`)

Aligned with the live hero section in [`src/components/landing/landing-sections.tsx`](./src/components/landing/landing-sections.tsx).

## Hero Headline (6 words — limit: 10 words or fewer)

> **Know what your LLMs actually cost.**

## Hero Subheadline (16 words — limit: 25 words or fewer)

> **Compare published token rates across 9 providers and calculate sequential savings with no double-counting or inflated estimates.**

## Primary CTA

> **Analyze workload**

---

## Social Proof Block *(MOCKED — Not Live on Production)*

> **[MOCKED SOCIAL PROOF — NOT REAL TESTIMONIALS]**  
> - *"We found $1,840/month in uncached support prompts and nightly GPT-4o classifications in under 90 seconds."* — **Mocked VP Engineering, Series A SaaS**  
> - *"Finally a calculator that doesn't double-count batch discounts on top of a model downgrade."* — **Mocked AI Infra Lead, Seed Startup**

---

## FAQ (5 Questions)

1. **Is my data stored?**  
   Workload configurations and generated optimization reports are stored only so your results and shareable URL continue working. We never ask for provider keys to run calculations, email and company details are kept separate, and public `/report/[id]` links strip all personal identifiers server-side.

2. **How accurate is this?**  
   All cost math is deterministic TypeScript using published per-1M token rates, cache read/write multipliers, and batch discounts checked on `2026-12-19` (`snap_2026_12_19_v1`). Because real traffic varies, assumptions such as cache hit rate and compact-model routing share are displayed alongside the calculation.

3. **Do I need an account or login to analyze a workload?**  
   No. Comparing published rates, running the multi-workload analyzer, importing CSV/JSON exports, and viewing shareable reports require no sign-in.

4. **How do you prevent double-counting overlapping discounts?**  
   Levers execute sequentially against remaining spend: (1) model sizing picks the eligible target model first, (2) prompt caching applies only to that target model's verified cache pricing and minimum token floor, (3) batch or off-peak discounts apply to remaining eligible spend, and (4) routing applies only to remaining primary spend.

5. **What if AI workload extraction fails or hits its limit?**  
   Only the optional plain-English description parser calls Google Gemini (`gemini-2.5-flash`) with strict Zod validation, an 8-second timeout, per-IP rate limiting, and a `$5/day` cap on the shared key. If unavailable or capped, you can temporarily use your own single-use Gemini API key (never saved) or continue directly in the manual workload builder.
