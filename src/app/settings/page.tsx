"use client";

import * as React from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { Download, KeyRound, ShieldAlert, Trash2, UserCheck } from "lucide-react";
import {
  CURRENCY_LABELS,
  CURRENCY_VALUES,
  PROVIDER_LABELS,
  REGION_LABELS,
  REGION_VALUES,
  type InferenceRegion,
  type ProviderId,
  type SupportedCurrency,
} from "@/lib/schemas/workload-constants";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

interface SettingsPayload {
  user: { userId: string; email: string | null };
  profile: {
    displayName: string;
    preferredCurrency: SupportedCurrency;
    preferredRegion: InferenceRegion;
  };
  connections: Array<{
    providerId: ProviderId;
    keyHint: string;
    keyVersion: string;
    lastSyncedAt: string | null;
    updatedAt: string;
  }>;
  recentReports: Array<{
    publicId: string;
    currency: string;
    currentMonthlyUsd: number;
    optimizedMonthlyUsd: number;
    createdAt: string;
    isPublic: boolean;
    revokedAt: string | null;
  }>;
}

export default function SettingsPage() {
  const { pushToast } = useToast();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const authConfigured = Boolean(supabaseUrl && supabaseAnonKey);

  const [loading, setLoading] = React.useState(true);
  const [accessToken, setAccessToken] = React.useState<string | null>(null);
  const [settings, setSettings] = React.useState<SettingsPayload | null>(null);

  const [displayName, setDisplayName] = React.useState("");
  const [currency, setCurrency] = React.useState<SupportedCurrency>("USD");
  const [region, setRegion] = React.useState<InferenceRegion>("global");
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [vaultProvider, setVaultProvider] = React.useState<"openai" | "anthropic">(
    "openai",
  );
  const [vaultKey, setVaultKey] = React.useState("");
  const [savingKey, setSavingKey] = React.useState(false);

  const loadWorkspaceSettings = React.useCallback(async (token: string) => {
    const res = await fetch("/api/settings", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setSettings(null);
      return;
    }
    const payload = (await res.json()) as SettingsPayload;
    setSettings(payload);
    setDisplayName(payload.profile.displayName);
    setCurrency(payload.profile.preferredCurrency);
    setRegion(payload.profile.preferredRegion);
  }, []);

  React.useEffect(() => {
    let active = true;
    async function init() {
      if (!authConfigured) {
        if (active) setLoading(false);
        return;
      }
      try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;
        if (session?.access_token) {
          setAccessToken(session.access_token);
          await loadWorkspaceSettings(session.access_token);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [authConfigured, supabaseUrl, supabaseAnonKey, loadWorkspaceSettings]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          displayName,
          preferredCurrency: currency,
          preferredRegion: region,
        }),
      });
      if (!res.ok) {
        pushToast({
          title: "Could not save profile",
          variant: "error",
        });
        return;
      }
      pushToast({ title: "Workspace preferences updated", variant: "success" });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveProviderKey(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || vaultKey.trim().length < 12) return;
    setSavingKey(true);
    try {
      const res = await fetch("/api/settings/providers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          providerId: vaultProvider,
          apiKey: vaultKey.trim(),
        }),
      });
      const payload = (await res.json()) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        pushToast({
          title: "Vault encryption rejected request",
          description: payload.error?.message,
          variant: "error",
        });
        return;
      }
      setVaultKey("");
      await loadWorkspaceSettings(accessToken);
      pushToast({
        title: "Encrypted credential stored",
        description: "AES-256-GCM envelope stored server-side.",
        variant: "success",
      });
    } finally {
      setSavingKey(false);
    }
  }

  async function handleDeleteConnection(providerId: ProviderId) {
    if (!accessToken) return;
    const res = await fetch(
      `/api/settings/providers?providerId=${encodeURIComponent(providerId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (res.ok) {
      await loadWorkspaceSettings(accessToken);
      pushToast({ title: "Credential disconnected", variant: "default" });
    }
  }

  async function handleExportAccountData() {
    if (!accessToken) return;
    const res = await fetch("/api/settings/export", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tokenledger-account-export.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAccount() {
    if (!accessToken) return;
    const res = await fetch("/api/settings", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      setAccessToken(null);
      setSettings(null);
      pushToast({
        title: "Workspace data erased",
        description: "Your profile, encrypted keys, and owned reports were deleted.",
        variant: "success",
      });
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <div className="border-b border-[var(--border-default)] pb-6">
        <h1 className="font-sans text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[1.75rem]">
          Settings
        </h1>
        <p className="mt-1.5 text-[14px] text-[var(--text-muted)]">
          Manage default currency and region preferences, encrypted read-only
          usage keys, data export, and account erasure.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-56 w-full rounded-md" />
      ) : !authConfigured || !settings ? (
        <Card>
          <CardHeader>
            <Badge variant="neutral" className="w-fit">Sign In Required</Badge>
            <CardTitle className="mt-2">
              {!authConfigured
                ? "Supabase Auth is not configured in this environment"
                : "Sign in to manage persisted account settings"}
            </CardTitle>
            <CardDescription>
              {!authConfigured
                ? "This local/preview deployment runs without external Supabase Auth credentials. You can still analyze workloads, import CSV/billing files, and export reports anonymously."
                : "You are not signed in. Sign in with Supabase Auth to store encrypted credentials or export multi-device history."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="accent">
              <Link href={authConfigured ? "/login" : "/analyze"}>
                {authConfigured ? "Go to sign in" : "Analyze workload"}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={authConfigured ? "/analyze" : "/"}>
                {authConfigured ? "Continue without account" : "Back to home"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Profile Settings */}
          <Card>
            <CardHeader className="border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.06em]">
                  Authenticated: {settings.user.email ?? settings.user.userId}
                </span>
              </div>
              <CardTitle>Default Analysis Preferences</CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <form
                onSubmit={handleSaveProfile}
                className="grid gap-4 sm:grid-cols-3"
              >
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Display name
                  </label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Engineering Lead"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Default currency
                  </label>
                  <Select
                    value={currency}
                    onValueChange={(c: SupportedCurrency) => setCurrency(c)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCY_VALUES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {CURRENCY_LABELS[c]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Preferred region
                  </label>
                  <Select
                    value={region}
                    onValueChange={(r: InferenceRegion) => setRegion(r)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {REGION_VALUES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {REGION_LABELS[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" variant="accent" disabled={savingProfile}>
                    {savingProfile ? "Saving..." : "Save preferences"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Encrypted Provider Credentials Vault */}
          <Card>
            <CardHeader className="border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.06em]">
                  AES-256-GCM Server Credential Vault
                </span>
              </div>
              <CardTitle>Connected Provider Usage Keys</CardTitle>
              <CardDescription>
                Credentials are encrypted server-side before storage and never
                returned cleanly to the browser after creation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              {settings.connections.length > 0 ? (
                <div className="divide-y divide-[var(--border-default)] rounded-md border border-[var(--border-default)]">
                  {settings.connections.map((conn) => (
                    <div
                      key={conn.providerId}
                      className="flex items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {PROVIDER_LABELS[conn.providerId]}
                        </p>
                        <p className="font-mono text-[var(--text-subtle)]">
                          Hint: {conn.keyHint} · Cipher {conn.keyVersion}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteConnection(conn.providerId)}
                        className="text-[var(--danger-text)]"
                      >
                        Disconnect
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}

              <form
                onSubmit={handleSaveProviderKey}
                className="grid gap-3 sm:grid-cols-3"
              >
                <Select
                  value={vaultProvider}
                  onValueChange={(v) =>
                    setVaultProvider(v as "openai" | "anthropic")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai">OpenAI (Usage API)</SelectItem>
                    <SelectItem value="anthropic">
                      Anthropic (Admin Usage API)
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="password"
                  value={vaultKey}
                  onChange={(e) => setVaultKey(e.target.value)}
                  placeholder="Read-only API key"
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={savingKey || vaultKey.trim().length < 12}
                >
                  {savingKey ? "Encrypting..." : "Encrypt & connect"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Data Export & Account Erasure */}
          <Card>
            <CardHeader className="border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 text-[var(--danger-text)]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.06em]">
                  Data Governance
                </span>
              </div>
              <CardTitle>Export or Delete Workspace Data</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={handleExportAccountData}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Export workspace JSON
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleDeleteAccount}
                className="text-[var(--danger-text)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete account &amp; owned reports
              </Button>
            </CardContent>
          </Card>

          <Alert variant="info" title="Owned reports">
            {settings.recentReports.length} report(s) linked to your workspace.
          </Alert>
        </div>
      )}
    </div>
  );
}
