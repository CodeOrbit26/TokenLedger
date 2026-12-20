import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/config/env";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as reportGet } from "@/app/api/reports/[id]/route";
import {
  diagnoseSupabaseUrl,
  getSupabaseServerClient,
  getSupabaseServerClientResult,
  resetSupabaseServerClientCache,
} from "@/lib/db/supabase-server";
import { ExternalServiceError } from "@/lib/errors";

const ORIGINAL_ENV = { ...process.env };

describe("Supabase server initialization & health diagnostics", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    resetServerEnvCache();
    resetSupabaseServerClientCache();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    resetServerEnvCache();
    resetSupabaseServerClientCache();
    vi.restoreAllMocks();
  });

  it("classifies SUPABASE_URL syntax issues without echoing raw values", () => {
    expect(diagnoseSupabaseUrl("")).toBe("missing");
    expect(
      diagnoseSupabaseUrl('"https://example.supabase.co"'),
    ).toBe("wrapped_in_quotes");
    expect(
      diagnoseSupabaseUrl("postgresql://postgres:secret@db.example.co:5432/postgres"),
    ).toBe("postgres_uri");
    expect(diagnoseSupabaseUrl("example.supabase.co")).toBe(
      "missing_http_scheme",
    );
    expect(diagnoseSupabaseUrl("https://[invalid")).toBe("malformed_url");
    expect(diagnoseSupabaseUrl("https://ihvbfgkpmvsjonwpgiuq.supabase.co")).toBeNull();
  });

  it("returns null cleanly when Supabase is unconfigured", async () => {
    expect(getSupabaseServerClient()).toBeNull();

    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      database: { status: string; reachable: boolean | null; configured: boolean };
    };
    expect(body.ok).toBe(true);
    expect(body.database.configured).toBe(false);
    expect(body.database.status).toBe("unconfigured");
    expect(body.database.reachable).toBeNull();
  });

  it("reports partial configuration without falling back silently or leaking secrets", async () => {
    process.env.SUPABASE_URL = "https://ihvbfgkpmvsjonwpgiuq.supabase.co";
    resetServerEnvCache();
    resetSupabaseServerClientCache();

    expect(() => getSupabaseServerClient()).toThrow(ExternalServiceError);

    const res = await healthGet();
    expect(res.status).toBe(503);
    const text = await res.text();
    const body = JSON.parse(text) as {
      ok: boolean;
      database: {
        status: string;
        reachable: boolean;
        urlPresent: boolean;
        serviceRoleKeyPresent: boolean;
        urlValid: boolean;
      };
    };
    expect(body.ok).toBe(false);
    expect(body.database.status).toBe("partial");
    expect(body.database.reachable).toBe(false);
    expect(body.database.urlPresent).toBe(true);
    expect(body.database.serviceRoleKeyPresent).toBe(false);
    expect(body.database.urlValid).toBe(true);
    expect(text).not.toContain("ihvbfgkpmvsjonwpgiuq.supabase.co");
  });

  it("returns 503 JSON diagnostics on /api/health and prevents 500 empty body for invalid SUPABASE_URL", async () => {
    const fakeSecretKey = "super-secret-service-role-sentinel-987654";
    const badPostgresUri = "postgresql://postgres:topsecret@db.internal:5432/postgres";
    process.env.SUPABASE_URL = badPostgresUri;
    process.env.SUPABASE_SERVICE_ROLE_KEY = fakeSecretKey;
    resetServerEnvCache();
    resetSupabaseServerClientCache();

    const { client, diagnostics } = getSupabaseServerClientResult();
    expect(client).toBeNull();
    expect(diagnostics.state).toBe("invalid_url");
    expect(diagnostics.urlIssue).toBe("postgres_uri");

    expect(() => getSupabaseServerClient()).toThrow(ExternalServiceError);

    const res = await healthGet();
    expect(res.status).toBe(503);
    const raw = await res.text();
    expect(raw).not.toContain(fakeSecretKey);
    expect(raw).not.toContain("topsecret");
    expect(raw).not.toContain(badPostgresUri);

    const body = JSON.parse(raw) as {
      ok: boolean;
      database: { status: string; errorCode: string; reachable: boolean };
    };
    expect(body.ok).toBe(false);
    expect(body.database.status).toBe("invalid_url");
    expect(body.database.errorCode).toBe("postgres_uri");
    expect(body.database.reachable).toBe(false);
  });

  it("serves demo-support-saas without crashing and returns 502 (not 404/500) for real lookups when Supabase URL is malformed", async () => {
    process.env.SUPABASE_URL = "ihvbfgkpmvsjonwpgiuq.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "dummy-service-role-key-value";
    resetServerEnvCache();
    resetSupabaseServerClientCache();

    const demoRes = await reportGet(
      new NextRequest("http://localhost:3000/api/reports/demo-support-saas"),
      { params: Promise.resolve({ id: "demo-support-saas" }) },
    );
    expect(demoRes.status).toBe(200);
    const demoBody = (await demoRes.json()) as { report: { publicId: string } };
    expect(demoBody.report.publicId).toBe("demo-support-saas");

    const realRes = await reportGet(
      new NextRequest("http://localhost:3000/api/reports/rep_missing123"),
      { params: Promise.resolve({ id: "rep_missing123" }) },
    );
    expect(realRes.status).toBe(502);
    const realBody = (await realRes.json()) as {
      error: { code: string; details?: { reason?: string; issue?: string } };
    };
    expect(realBody.error.code).toBe("EXTERNAL_SERVICE_ERROR");
    expect(realBody.error.details?.reason).toBe("invalid_url");
    expect(realBody.error.details?.issue).toBe("missing_http_scheme");
  });

  it("initializes cleanly when SUPABASE_URL is a valid https:// URL", () => {
    process.env.SUPABASE_URL = "https://ihvbfgkpmvsjonwpgiuq.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "dummy-service-role-key-value";
    resetServerEnvCache();
    resetSupabaseServerClientCache();

    const { client, diagnostics } = getSupabaseServerClientResult();
    expect(client).not.toBeNull();
    expect(diagnostics.state).toBe("configured");
    expect(diagnostics.urlValid).toBe(true);
    expect(diagnostics.urlIssue).toBeNull();
  });

  it("returns 404 (not 500) for missing report ID when Supabase is unconfigured", async () => {
    const res = await reportGet(
      new NextRequest("http://localhost:3000/api/reports/rep_nonexistent999"),
      { params: Promise.resolve({ id: "rep_nonexistent999" }) },
    );
    expect(res.status).toBe(404);
  });
});
