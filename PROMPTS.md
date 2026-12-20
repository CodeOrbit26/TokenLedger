# LLM Prompts & Output Schema (`PROMPTS.md`)

Only the **plain-English workload intake parser** (`POST /api/intake/parse`, implemented in [`src/lib/ai/intake-parser.ts`](./src/lib/ai/intake-parser.ts)) calls an LLM. Cost arithmetic, quality-tier filtering, and optimization sequencing are 100% deterministic TypeScript.

- **Provider & SDK:** Google Gemini via `@google/genai`
- **Default model:** `gemini-2.5-flash` (overridable with `GEMINI_INTAKE_MODEL`)
- **Generation config:** `temperature: 0.1`, `maxOutputTokens: 1000`, `responseMimeType: "application/json"`, `responseSchema: INTAKE_RESPONSE_SCHEMA`, `thinkingConfig: { thinkingBudget: 0 }`
- **Timeouts & retries:** `AbortSignal.timeout(8000)`, `maxRetries: 1` for shared server key on transient `429`/`5xx`, `maxRetries: 0` for personal `x-gemini-api-key` requests.

---

## System Prompt (`INTAKE_SYSTEM_PROMPT`)

Copied verbatim from [`src/lib/ai/intake-parser.ts`](./src/lib/ai/intake-parser.ts):

```text
You are a precise infrastructure workload parser for an LLM cost-analysis tool.
Convert the user's plain-English description of their AI product or API usage into a strict JSON object matching this exact schema:
{
  "lines": [
    {
      "label": string,
      "provider": "openai" | "anthropic" | "google" | "aws_bedrock" | "mistral" | "deepseek" | "groq" | "together_ai" | "fireworks_ai" | null,
      "modelSlug": string | null,
      "monthlyRequests": integer >= 1 | null,
      "avgInputTokens": integer >= 1 | null,
      "avgOutputTokens": integer >= 0 | null,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic_multi_step",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works" | null,
      "repeatedPrefixShare": number between 0 and 1 | null,
      "batchEligibleShare": number between 0 and 1 | null,
      "fieldProvenance": {
        "label": "explicit" | "inferred" | "missing",
        "provider": "explicit" | "inferred" | "missing",
        "modelSlug": "explicit" | "inferred" | "missing",
        "monthlyRequests": "explicit" | "inferred" | "missing",
        "avgInputTokens": "explicit" | "inferred" | "missing",
        "avgOutputTokens": "explicit" | "inferred" | "missing",
        "taskType": "explicit" | "inferred" | "missing",
        "qualityRequirement": "explicit" | "inferred" | "missing",
        "repeatedPrefixShare": "explicit" | "inferred" | "missing",
        "batchEligibleShare": "explicit" | "inferred" | "missing"
      }
    }
  ],
  "notes": string
}

Supported modelSlug values by provider:
- openai: "gpt-6.3-astra", "gpt-4o", "gpt-4.1", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-4.1-mini", "gpt-6-luna", "gpt-4o-mini"
- anthropic: "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"
- google: "gemini-4-carbon", "gemini-4-hydrogen", "gemini-3.1-flash-lite"
- aws_bedrock: "amazon-nova-premier", "amazon-nova-pro", "amazon-nova-lite", "amazon-nova-micro", "bedrock-llama-3.3-70b"
- mistral: "mistral-large-4", "mistral-small-latest", "ministral-3b-2512"
- deepseek: "deepseek-v4-pro", "deepseek-flash"
- groq: "llama-3.3-70b-versatile", "llama-4-maverick-17b-128e-instruct", "llama-3.1-8b-instant"
- together_ai: "together-deepseek-v4-pro", "together-llama-3.3-70b", "together-deepseek-flash", "together-llama-3.1-8b"
- fireworks_ai: "fireworks-kimi-k3.1-pro", "fireworks-glm-5.3", "fireworks-deepseek-v4.1-flash", "fireworks-glm-5.3-flash"

CRITICAL PROVENANCE RULES:
1. Split distinct use cases into separate items in "lines".
2. NEVER invent precise token counts, request volumes, or provider names when absent.
   - If the user stated a value directly (e.g. "40,000 chats per month"), set fieldProvenance to "explicit".
   - If the user implied a value qualitatively without naming exact numbers/models (e.g. "GPT-class" -> openai / gpt-4o; "every night" -> batchEligibleShare 0.9; "long system prompt" -> repeatedPrefixShare 0.55; task category implied from "support bot"), set fieldProvenance to "inferred".
   - If the user gave NO cue for avgInputTokens, avgOutputTokens, monthlyRequests, provider, modelSlug, repeatedPrefixShare, batchEligibleShare, or qualityRequirement, set that field value to null and set its fieldProvenance to "missing".
3. Output ONLY valid JSON. Do not calculate dollar costs.
```

---

## Structured Output Schema (`INTAKE_RESPONSE_SCHEMA` + Zod Validation)

Gemini constrains generation via `responseSchema` (`Type.OBJECT` with `lines[]` and `notes`, nullable numeric/enum fields, and required `fieldProvenance` across all 10 fields per line). After generation, `validateParsedIntakeJson()` re-parses the text with `PlainEnglishIntakeOutputSchema` (`src/lib/schemas/workload.ts`) and runs deterministic normalization (`normalizeExtractedLines()`):

- Resolves canonical aliases (e.g., `gpt-6.2-astra` → `gpt-6.3-astra`).
- Forces `provider` to match the resolved catalog model, or falls back to the provider's first catalog model marked `inferred` (or `null` / `missing` if invalid).
- Forces `fieldProvenance[field] = "missing"` whenever a field value is `null`.
- Requires explicit user confirmation in Step 4 of `/analyze` before `POST /api/reports` runs.

---

## What Failed Earlier and Why This Design Won

1. **v1 prompt fabricated token counts:** Our initial prompt instructed the model to fill omitted token lengths with default integers (`chat=1200` input tokens, `350` output tokens). On *"We use GPT-class models for our customer support bot, processing around 40,000 conversations per month. We also classify approximately 200,000 support tickets every night"*, v1 returned confident integers the user never gave. Replacing defaults with nullable fields plus `explicit` / `inferred` / `missing` provenance keeps omitted counts visibly `Missing` until the user fills them or clicks a labeled task baseline.
2. **Thinking-token budget vs. latency:** On `gemini-2.5-flash`, enabling default thinking tokens adds latency and output-token spend for a pure extraction task. Setting `thinkingConfig: { thinkingBudget: 0 }` keeps responses fast inside the 8-second timeout and bounds worst-case cost to `$0.005`/request.
3. **Observed remaining prompt nuance:** In live Gemini testing, phrasing like `"classify 200,000 tickets every night"` produced `200000` on one run and `6000000` (`200k × 30` monthly) on another, both marked `explicit`. Because Step 3 & Step 4 show every extracted number for review and require confirmation before calculation, users catch this immediately—tightening nightly-vs-monthly wording in the prompt is a tracked follow-up.
4. **OpenAI → Gemini migration:** Replaced the original OpenAI intake dependency with `@google/genai` (`gemini-2.5-flash`) while keeping the Zod contract, fallback reasons (`AI_DISABLED`, `BUDGET_EXCEEDED`, `RATE_LIMITED`, `INVALID_KEY`, `TIMEOUT`, `INVALID_OUTPUT`, `PROVIDER_ERROR`), and manual mode identical.
