# LLM Prompts & Output Schema (`PROMPTS.md`)

Only the **plain-English workload intake parser** (`/api/intake/parse`) calls an LLM. Cost arithmetic, quality-tier filtering, and lever sequencing are 100% deterministic TypeScript.

---

## System Prompt (`INTAKE_PARSER_SYSTEM_PROMPT`)

```text
You are a precise infrastructure workload parser for an LLM cost-analysis tool.
Convert the user's plain-English description of their AI product or API usage into a strict JSON object matching the required schema.

Rules:
1. Split distinct use cases into separate items in "lines" (e.g., a live support bot and a nightly batch tagging job are two separate lines).
2. Map mentions of models onto exact supported catalog slugs when clear; otherwise choose the closest active baseline model and include "provider" and "modelSlug" in "inferredFields".
3. Never invent numbers without recording which fields were estimated in "inferredFields".
4. Reasonable defaults when omitted (always mark in "inferredFields"):
   - avgInputTokens: chat=1200, classification_extraction=500, summarisation=2500, code_generation=2000, rag_qa=3000, agentic_multi_step=4000
   - avgOutputTokens: chat=350, classification_extraction=80, summarisation=400, code_generation=600, rag_qa=450, agentic_multi_step=900
   - repeatedPrefixShare: 0.55 if "system prompt" or "long context" is mentioned, else 0.25
   - batchEligibleShare: 0.90 if "nightly", "batch", "offline", or "async" is mentioned, else 0.0
   - qualityRequirement: "good_enough" unless the user says "must stay frontier" / "highest quality" ("must_stay_frontier") or "cheapest" ("cheapest_that_works").
5. Return ONLY valid JSON matching the schema. Do not compute dollar costs.
```

---

## Output JSON Schema (Validated by Zod)

The API validates the LLM response against `PlainEnglishIntakeOutputSchema` (`src/lib/schemas/workload.ts`):
- `lines`: array (`1..8` items) of `{ label, provider, modelSlug, monthlyRequests, avgInputTokens, avgOutputTokens, taskType, qualityRequirement, repeatedPrefixShare, batchEligibleShare, inferredFields }`
- `notes`: short string summarizing assumptions made during extraction.

## Why It Is Written This Way

1. **Explicit `inferredFields` contract:** Forces the model to flag every field it guessed so the UI can visually highlight inferred assumptions for human review before cost calculation.
2. **Zero pricing math in prompt:** Prevents hallucinated token rates or double-counted savings.
3. **Graceful fallback:** On API key absence, `AbortSignal.timeout(8000)`, rate limit, `$5/day` spend cap, or Zod schema rejection, the route returns a typed fallback response and the `/analyze` UI lets the user edit/submit manually.
