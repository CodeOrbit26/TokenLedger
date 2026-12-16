"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Lock, Share2 } from "lucide-react";
import { brandConfig } from "@/config/brand";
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

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/report/${publicId}`
      : `${brandConfig.appUrl}/report/${publicId}`;

  const shareText = encodeURIComponent(
    `Ran an LLM cost audit with ${brandConfig.appName}: spotted ${formatUsd(annualSavingsUsd)}/yr (${savingsPercentage}%) in optimization savings across model sizing, caching & batching.`,
  );
  const encodedUrl = encodeURIComponent(shareUrl);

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

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share report
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share sanitized public report</DialogTitle>
          <DialogDescription>
            Anyone with this link can view models, workload volumes, and savings
            breakdowns.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Privacy enforced: email addresses, company names, and raw intake
              notes are stripped at the server.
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

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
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
