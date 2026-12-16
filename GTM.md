# Go-To-Market Plan (`GTM.md`)

## Exact Target User

**VP of Engineering or Head of AI Infrastructure at Seed-to-Series B B2B SaaS startups** ($1M–$15M ARR, 15–120 employees, spending **$3,000–$40,000/month** across OpenAI, Anthropic, or Google Gemini APIs). They own AI product reliability and cloud gross margin, sit directly between product squads shipping features on frontier defaults and the CFO reviewing unit economics.

## The Triggering Moment

Two events force action within 48 hours: (1) the monthly AI API invoice jumps 40%+ after launching an extraction, RAG, or background batch pipeline, pulling product gross margin below 70%, and (2) the founder or finance lead asks in Slack, *"Why did our OpenAI bill double this month and what happens if we cut it?"* They search Google and AI communities for *"reduce OpenAI API cost without hurting quality"*, *"prompt caching vs model downgrade calculator"*, or *"Claude Sonnet vs GPT-4o cost comparison"*.

## Where They Spend Time Online

- **Communities:** MLOps Community Slack (`#llm-in-production`), Latent Space Discord (`#model-evals`), Hacker News (`Show HN` threads on LLM inference cost).
- **Newsletters & Blogs:** *The Pragmatic Engineer*, *Latent Space*, *Ben's Bites*, and Simon Willison's web log.
- **Social Channels:** AI Infrastructure & Inference Engineering X lists (`#llms`, `#mlops`) and technical engineering subreddits (`r/LocalLLaMA`, `r/MachineLearning`).

## Getting the First 100 Users in 30 Days ($0 Paid Budget)

1. **Days 1–7 (Benchmark & Tool Launch):** Publish a technical teardown post (*"Why prompt caching on a model you should downgrade double-counts your LLM savings"*) linking directly to TokenLedger's zero-login `/analyze` calculator and a live public `/report/demo-support-saas` link on Hacker News and MLOps Community Slack. Target: 40 users.
2. **Days 8–18 (Public Teardowns & Open Pricing Matrix):** Share 10 anonymized real SaaS workload patterns as public `/report/[id]` cards on X and LinkedIn with exact benchmark citations, inviting engineering leads to run their own stack and reply with results. Target: 35 users.
3. **Days 19–30 (Direct Founder/CTO Outreach):** Message 30 engineering leads hiring for AI Engineer roles on YC Work at a Startup / Wellfound offering a 90-second self-serve token audit and offering to review their `/report/[id]` trade-offs asynchronously. Target: 25 users.

## One Distribution Channel Only Meterline Could Use

**Gateway Telemetry Benchmarks & Billing-Digest Triggers.** Because Meterline operates a multi-provider routing gateway, it holds aggregated telemetry across live enterprise API traffic (without reading private customer payloads). Meterline can publish monthly empirical benchmarks (*"61% of classification calls routed through gateways still use flagship models without caching"*) and embed a one-click **"Benchmark your unrouted spend in TokenLedger"** link inside monthly gateway usage summaries and SDK migration guides.

## Good Week-1 Numbers

- **250+** unique technical visitors
- **60+** completed workload analyses (`>= 24%` landing-to-report conversion)
- **15+** saved email reports (`>= 25%` report-to-email capture)
- **4+** high-savings leads (`>= $1,000/month` savings band) requesting a Meterline committed-capacity walkthrough
