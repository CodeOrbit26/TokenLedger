"use client";

import * as React from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { ArrowRight, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const authConfigured = Boolean(supabaseUrl && supabaseAnonKey);

  const [email, setEmail] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<{
    variant: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!authConfigured) return;
    setSending(true);
    setStatusMessage(null);
    try {
      const supabase = createClient(supabaseUrl, supabaseAnonKey);
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/settings`
          : undefined;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        setStatusMessage({
          variant: "error",
          title: "Authentication error",
          message: error.message,
        });
      } else {
        setStatusMessage({
          variant: "success",
          title: "Check your inbox",
          message:
            "Sent a one-time Supabase sign-in link to your email address.",
        });
      }
    } catch {
      setStatusMessage({
        variant: "error",
        title: "Network failure",
        message: "Unable to contact Supabase Auth service.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6 sm:py-16">
      <Card>
        <CardHeader className="border-b border-[var(--border-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Optional workspace account
            </span>
            <KeyRound
              className="h-4 w-4 text-[var(--text-subtle)]"
              aria-hidden="true"
            />
          </div>
          <CardTitle className="mt-1 font-sans text-lg font-semibold tracking-[-0.02em]">
            Sign in to {`TokenLedger`}
          </CardTitle>
          <CardDescription>
            Analyzing workloads and sharing sanitized reports never require an
            account. Sign in only if you want multi-device saved report history
            or AES-256-GCM encrypted read-only provider usage keys.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          {!authConfigured ? (
            <Alert
              variant="info"
              title="Supabase Auth is not configured in this environment"
            >
              Public client variables{" "}
              <span className="font-mono text-xs">
                NEXT_PUBLIC_SUPABASE_URL
              </span>{" "}
              and{" "}
              <span className="font-mono text-xs">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </span>{" "}
              are currently unset. Anonymous cost analysis works without login.
            </Alert>
          ) : (
            <form onSubmit={handleMagicLink} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Work or personal email
                </label>
                <Input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@company.com"
                />
              </div>

              <Button
                type="submit"
                variant="accent"
                className="w-full"
                disabled={sending}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                {sending ? "Sending magic link..." : "Send magic link"}
              </Button>
            </form>
          )}

          {statusMessage ? (
            <Alert variant={statusMessage.variant} title={statusMessage.title}>
              {statusMessage.message}
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-[var(--success-text)]"
                aria-hidden="true"
              />
              Tenant isolation enforced via Supabase RLS
            </span>
            <Link
              href="/analyze"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[var(--accent-text)] hover:underline"
            >
              Continue anonymously
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
