# TokenLedger — Verified Provider Pricing Data Sources (`docs/PRICING_DATA_SOURCES.md`)

**Verification Timestamp:** `2026-12-19T06:00:00Z`  
**Snapshot ID:** `snap_2026_12_19_v1`  
**Pricing Version:** `2026-12-19.v1`  
**Canonical Currency:** USD per 1,000,000 tokens (`per_1m_tokens`). Non-USD currency views use indicative reference multipliers (`USD=1.0`, `EUR=0.95`, `GBP=0.79`, `INR=84.90`, snapshot `2026-12-17`) cleanly labeled with FX disclaimers.

---

## 1. Policy Against Fabricated Data

- Every model price and rate rule traces to its vendor pricing documentation checked live on **2026-12-17** (with `gemini-3.1-flash-lite` and Groq Enterprise terms re-verified on **2026-12-19**).
- Where a provider omits a capability (for example, Groq does not offer prompt prefix caching or 24-hour Batch API discounts; DeepSeek uses 50% Off-Peak UTC windows instead of a separate 24-hour Batch API), the field is recorded explicitly as `null` (`unavailable`) or `0` batch discount and excluded from that optimization lever.
- Where independent cross-task leaderboard placement is unavailable (Amazon Nova Premier/Pro/Lite/Micro, Fireworks Kimi K3.1 Pro, GLM 5.3, GLM 5.3 Flash), `qualityTier` is marked **`"unverified"`** and blocked from automatic quality-preserving model downgrades.
- Published TTFT latency (`measuredLatencyMs`) is `null` across unbenchmarked entries rather than guessed, causing `latencySlaMs` filters to exclude unverified models until live telemetry is attached.

---

## 2. Verified 9-Provider Pricing Registry (35 Models)

| Provider | Official Source URL | Models & Standard Input / Output ($ per 1M) | Caching, Batch & Regional Conditions |
| :--- | :--- | :--- | :--- |
| **OpenAI** | https://openai.com/api/pricing/ | `gpt-6.3-astra` ($8.00 / $40.00), `gpt-6.2-sol` ($2.00 / $10.00), `gpt-6.1-terra` ($1.00 / $5.00), `gpt-6-luna` ($0.10 / $0.50), `gpt-4o` ($2.50 / $10.00), `gpt-4.1` ($2.00 / $8.00), `gpt-4.1-mini` ($0.40 / $1.60), `gpt-4o-mini` ($0.15 / $0.60) | >=1,024 prefix floor; 50% 24h Batch API; 2x >272K context on GPT-6 series; ~1.1x US residency. |
| **Anthropic** | https://www.anthropic.com/pricing | `claude-opus-5-5` ($4.00 / $20.00), `claude-sonnet-5-5` ($2.00 / $10.00), `claude-haiku-5-5` ($0.10 / $0.50 <=100K; 5x >100K) | Cache write 1.25x (5m TTL); Haiku enforces 4,096 min tokens & 5x >100K; 50% Batch; 1.1x US zone. |
| **Google (Gemini)** | https://ai.google.dev/gemini-api/docs/pricing | `gemini-4-carbon` ($4.00 / $20.00), `gemini-4-hydrogen` ($1.50 / $7.50), `gemini-3.1-flash-lite` (**$0.25 / $1.50**, corrected from legacy $0.10/$0.40 on 2026-12-19) | Context caching floor 4,096 (Carbon/Hydrogen) or 2,048 (Flash-Lite; $1.00/1M/hr storage; audio $0.50/1M); 50% Batch API ($0.125/$0.75 on Flash-Lite). |
| **AWS Bedrock** | https://aws.amazon.com/bedrock/pricing/ | `amazon-nova-premier` ($2.50 / $12.50), `amazon-nova-pro` ($0.80 / $3.20), `amazon-nova-lite` ($0.06 / $0.24), `amazon-nova-micro` ($0.035 / $0.14), `bedrock-llama-3.3-70b` ($0.72 / $0.72) | 50% S3 Batch on Nova models; 75% cache read discount on Pro/Lite/Micro; `ap-south-1` via Cross-Region Inference Profiles. Nova cross-task parity marked `unverified`. |
| **Mistral AI** | https://mistral.ai/pricing | `mistral-large-4` (**$0.70 / $2.10**, corrected from legacy $1.36/$4.18), `mistral-small-latest` ($0.15 / $0.60), `ministral-3b-2512` ($0.10 / $0.10) | 90% cache read discount (>=1,024 tokens); 50% Batch API; ~1.1x EU geo-pinning. Ministral 3B blocked on code/agentic tasks. |
| **DeepSeek** | https://api-docs.deepseek.com/quick_start/pricing | `deepseek-v4-pro` (Peak $1.32 / $3.96; Off-Peak $0.66 / $1.98), `deepseek-flash` (Peak $0.30 / $1.20; Off-Peak $0.15 / $0.60) | 64-token disk KV cache read; **no 24h Batch API**; automatic 50% Off-Peak UTC schedule modeled separately via `workloadDistribution`. |
| **Groq** | https://groq.com/pricing | `llama-3.3-70b-versatile` ($0.59 / $0.79*), `llama-4-maverick-17b-128e-instruct` ($0.20 / $0.60), `llama-3.1-8b-instant` ($0.05 / $0.08*) | *Reference list rates; production SLAs/dedicated capacity require Enterprise / Contact Sales terms (re-verified 2026-12-19). **No prefix caching or 24h Batch discounts**. |
| **Together AI** | https://www.together.ai/pricing | `together-deepseek-v4-pro` ($1.32 / $3.96), `together-llama-3.3-70b` ($0.88 / $0.88), `together-deepseek-flash` ($0.14 / $0.28), `together-llama-3.1-8b` ($0.18 / $0.18) | 50% Batch API discount; prefix cache read ($0.03/1M) on Flash tier. |
| **Fireworks AI** | https://fireworks.ai/pricing | `fireworks-kimi-k3.1-pro` ($2.00 / $10.00), `fireworks-glm-5.3` ($1.40 / $4.40), `fireworks-deepseek-v4.1-flash` ($0.30 / $1.20), `fireworks-glm-5.3-flash` ($0.15 / $0.50) | 50% Spot async batch; ~1.25x US geo-pinning; Kimi & GLM cross-task quality placements marked `unverified`. |

---

## 3. Immutable Snapshot Pipeline & Change Logs

- Historical pricing rows live in append-only `public.pricing_snapshots` (`PRIMARY KEY (snapshot_id, model_slug)`) alongside `public.pricing_change_logs`, generated dynamically by `computeSnapshotChangeLogs()` in `src/lib/catalog/validation.ts` and persisted via `runControlledPricingIngestion()` (`src/lib/catalog/ingestion.ts`).
- `POST /api/pricing/refresh` supports weekly cron validation (`vercel.json`: Monday `05:00 UTC`), gated in production by `Authorization: Bearer <CRON_SECRET>`.
