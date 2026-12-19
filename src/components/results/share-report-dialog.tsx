"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  ExternalLink,
  Lock,
  Share2,
  ShieldOff,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import { DEMO_REPORT_ID } from "@/lib/reports/sample-workloads";
import { formatUsd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

export function ShareReportDialog({
  publicId,
  annualSavingsUsd,
  savingsPercentage,
}: {
  publicId: string;
  annualSavingsUsd: number;
  savingsPercentage: number;
}) {
  const { pushToast } = useToast();
  const [copied, setCopied] = React.useState(false);
  const [shareMeta, setShareMeta] = React.useState<{
    isPublic: boolean;
    expiresAt: string | null;
    revokedAt: string | null;
  } | null>(null);
  const [expiryHours, setExpiryHours] = React.useState<string>("never");
  const [updating, setUpdating] = React.useState(false);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/report/${publicId}`
      : `${brandConfig.appUrl}/report/${publicId}`;

  const shareText = encodeURIComponent(
    `Ran an LLM cost audit with ${brandConfig.appName}: modeled ${formatUsd(annualSavingsUsd)}/yr (${savingsPercentage}%) optimization potential across model sizing, caching & batching.`,
  );
  const encodedUrl = encodeURIComponent(shareUrl);

  async function refreshShareState() {
    try {
      const res = await fetch(`/api/reports/${publicId}/share`);
      if (res.ok) {
        const data = (await res.json()) as {
          share?: {
            isPublic: boolean;
            expiresAt: string | null;
            revokedAt: string | null;
          };
        };
        if (data.share) setShareMeta(data.share);
      }
    } catch {
      // Non-fatal in preview
    }
  }

  async function updateShare(params: { isPublic: boolean; revokeNow?: boolean }) {
    setUpdating(true);
    try {
      const token =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem(`tokenledger_share_token_${publicId}`)
          : null;
      const hoursNum =
        expiryHours === "never" ? null : Number(expiryHours) || null;
      const res = await fetch(`/api/reports/${publicId}/share`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "x-share-edit-token": token } : {}),
        },
        body: JSON.stringify({
          isPublic: params.isPublic,
          expiresInHours: hoursNum,
          revokeNow: params.revokeNow ?? false,
        }),
      });
      const payload = (await res.json()) as {
        share?: {
          isPublic: boolean;
          expiresAt: string | null;
          revokedAt: string | null;
        };
        error?: { message?: string };
      };
      if (!res.ok || !payload.share) {
        pushToast({
          title: "Could not update share settings",
          description: payload.error?.message ?? "Owner session or edit token required.",
          variant: "error",
        });
        return;
      }
      setShareMeta(payload.share);
      pushToast({
        title: params.revokeNow
          ? "Public link revoked"
          : payload.share.isPublic
            ? "Public sharing enabled"
            : "Public sharing paused",
        variant: "success",
      });
    } catch {
      pushToast({
        title: "Network error",
        description: "Unable to reach share controls right now.",
        variant: "error",
      });
    } finally {
      setUpdating(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      pushToast({
        title: "Public report link copied",
        description: "Email and company name are stripped from this URL.",
        variant: "success",
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      pushToast({
        title: "Unable to copy automatically",
        description: shareUrl,
        variant: "error",
      });
    }
  }

  const isRevokedOrPrivate =
    shareMeta !== null && (!shareMeta.isPublic || Boolean(shareMeta.revokedAt));

  return (
    <Dialog onOpenChange={(open) => open && void refreshShareState()}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          Share report
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share sanitized public report</DialogTitle>
          <DialogDescription>
            Anyone with an active link can inspect model choices, token volumes,
            and cost optimization math without seeing contact PII.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <div className="flex items-center gap-2 rounded-sm border border-[var(--success-border)] bg-[var(--success-soft)] px-3 py-2 text-xs text-[var(--success-text)]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Privacy enforced: email addresses, company names, and raw intake
              notes are stripped at the database projection layer.
            </span>
          </div>

          <div className="flex gap-2">
            <Input
              readOnly
              value={shareUrl}
              aria-label="Public report URL"
              className="font-mono text-xs"
            />
            <Button type="button" variant="accent" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy
                </>
              )}
            </Button>
          </div>

          {publicId !== DEMO_REPORT_ID ? (
            <div className="space-y-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-primary)]">
                  Sharing Consent &amp; Link Lifecycle
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {shareMeta?.revokedAt
                    ? "Revoked"
                    : shareMeta?.isPublic === false
                      ? "Private only"
                      : shareMeta?.expiresAt
                        ? `Expires ${new Date(shareMeta.expiresAt).toLocaleDateString()}`
                        : "Active public link"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40">
                  <Select value={expiryHours} onValueChange={setExpiryHours}>
                    <SelectTrigger aria-label="Link expiration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="never">No expiry</SelectItem>
                      <SelectItem value="24">Expire in 24 hours</SelectItem>
                      <SelectItem value="168">Expire in 7 days</SelectItem>
                      <SelectItem value="720">Expire in 30 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={updating}
                  onClick={() => updateShare({ isPublic: true })}
                >
                  {isRevokedOrPrivate ? "Re-enable link" : "Apply expiry"}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={updating || Boolean(shareMeta?.revokedAt)}
                  onClick={() => updateShare({ isPublic: false, revokeNow: true })}
                  className="text-[var(--danger-text)]"
                >
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Revoke link
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button asChild variant="outline" size="sm">
              <a
                href={`https://twitter.com/intent/tweet?text=${shareText}&url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share on X / Twitter
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Share on LinkedIn
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </Button>
            <Button asChild variant="secondary" size="sm" className="ml-auto">
              <Link href={`/report/${publicId}`}>Open public view</Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
