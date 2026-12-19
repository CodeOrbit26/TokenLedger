import { describe, expect, it, vi } from "vitest";
import {
  parseBillingExportCsv,
  parseGenericWorkloadCsv,
  parseWorkloadJson,
} from "@/lib/intake/importers";
import { syncProviderUsageReadOnly } from "@/lib/providers/usage-sync";

describe("Phase 3 — CSV, JSON, Billing Export & Read-Only Provider Usage Importers", () => {
  it("parses standard CSV workload tables accurately and tracks explicit vs estimated fields", () => {
    const csv = [
      'label,provider,model,monthly_requests,avg_input_tokens,avg_output_tokens,task_type,quality_requirement,repeated_prefix_share,batch_eligible_share,region,latency_sla_ms',
      '"Support Bot, Tier 1",openai,gpt-4o,40000,2500,500,chat,good_enough,50%,0%,us,1800',
      'Bedrock Summarizer,aws_bedrock,amazon-nova-pro,12000,3200,400,summarisation,cheapest_that_works,0.3,0.8,ap_south_1,',
    ].join("\n");

    const res = parseGenericWorkloadCsv(csv);
    expect(res.ok).toBe(true);
    expect(res.lines).toHaveLength(2);
    expect(res.lines[0]?.label).toBe("Support Bot, Tier 1");
    expect(res.lines[0]?.repeatedPrefixShare).toBe(0.5);
    expect(res.lines[0]?.region).toBe("us");
    expect(res.lines[0]?.latencySlaMs).toBe(1800);
    expect(res.lines[1]?.provider).toBe("aws_bedrock");
    expect(res.lines[1]?.region).toBe("ap_south_1");
  });

  it("parses JSON workloads with alias normalization and rejects unrecognized models", () => {
    const validJson = JSON.stringify({
      currency: "INR",
      rankingObjective: "cheapest_compatible",
      lines: [
        {
          label: "Legacy JSON Spec",
          provider: "openai",
          modelSlug: "gpt-6.2-astra",
          monthlyRequests: 10_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 300,
          taskType: "code_generation",
        },
      ],
    });
    const okRes = parseWorkloadJson(validJson);
    expect(okRes.ok).toBe(true);
    expect(okRes.currency).toBe("INR");
    expect(okRes.lines[0]?.modelSlug).toBe("gpt-6.3-astra");

    const badJson = JSON.stringify([{ modelSlug: "nonexistent-xyz", monthlyRequests: 10, avgInputTokens: 10, avgOutputTokens: 10 }]);
    const badRes = parseWorkloadJson(badJson);
    expect(badRes.ok).toBe(false);
    expect(badRes.errors[0]).toMatch(/unrecognized model/i);
  });

  it("imports OpenAI and Anthropic billing CSVs with 30-day normalization and imported_billing vs estimated provenance", () => {
    const openaiCsv = [
      "date,model,num_model_requests,input_tokens,output_tokens,input_cached_tokens",
      "2026-12-01,gpt-4o-2024-08-06,5000,5000000,1000000,2000000",
      "2026-12-02,gpt-4o-2024-08-06,5000,5000000,1000000,2000000",
    ].join("\n");

    const res = parseBillingExportCsv(openaiCsv, "openai");
    expect(res.ok).toBe(true);
    expect(res.formatDetected).toBe("billing_openai");
    expect(res.lines[0]?.modelSlug).toBe("gpt-4o");
    expect(res.lines[0]?.dataSource).toBe("billing_csv");
    expect(res.lines[0]?.fieldProvenance?.monthlyRequests).toBe("imported_billing");
    expect(res.lines[0]?.fieldProvenance?.taskType).toBe("estimated");

    const anthropicCsv = [
      "usage_date,model,uncached_input_tokens,cache_read_input_tokens,output_tokens,requests",
      "2026-12-01,claude-sonnet-5-5,6000000,4000000,2000000,10000",
    ].join("\n");
    const antRes = parseBillingExportCsv(anthropicCsv, "auto");
    expect(antRes.ok).toBe(true);
    expect(antRes.formatDetected).toBe("billing_anthropic");
    expect(antRes.lines[0]?.repeatedPrefixShare).toBeCloseTo(0.4, 2);
  });

  it("imports AWS Bedrock CUR CSV exports and marks proportionally derived requests as estimated", () => {
    const curCsv = [
      "lineItem/ProductCode,lineItem/UsageType,product/model,lineItem/UsageAmount,pricing/unit",
      "AmazonBedrock,APS1-InputTokenCount,amazon.nova-pro-v1:0,15000000,Tokens",
      "AmazonBedrock,APS1-OutputTokenCount,amazon.nova-pro-v1:0,3000000,Tokens",
    ].join("\n");

    const res = parseBillingExportCsv(curCsv);
    expect(res.ok).toBe(true);
    expect(res.formatDetected).toBe("billing_aws_bedrock");
    expect(res.lines[0]?.modelSlug).toBe("amazon-nova-pro");
    expect(res.lines[0]?.fieldProvenance?.monthlyRequests).toBe("estimated");
    expect(res.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it("handles read-only OpenAI Usage API sync accurately and rejects unsupported providers cleanly", async () => {
    const unsupported = await syncProviderUsageReadOnly({
      provider: "groq",
      apiKey: "gsk_test_1234567890",
    });
    expect(unsupported.ok).toBe(false);
    expect(unsupported.reason).toBe("UNSUPPORTED_USAGE_API");

    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              results: [
                {
                  model: "gpt-4o",
                  input_tokens: 10_000_000,
                  output_tokens: 2_000_000,
                  input_cached_tokens: 5_000_000,
                  num_model_requests: 10_000,
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const synced = await syncProviderUsageReadOnly({
      provider: "openai",
      apiKey: "sk-admin-test-key-12345",
      days: 30,
      fetchImpl: mockFetch,
    });
    expect(synced.ok).toBe(true);
    expect(synced.lines[0]?.dataSource).toBe("provider_usage_api");
    expect(synced.lines[0]?.fieldProvenance?.monthlyRequests).toBe("verified_provider");
    expect(synced.lines[0]?.repeatedPrefixShare).toBeCloseTo(0.5, 2);
  });
});
