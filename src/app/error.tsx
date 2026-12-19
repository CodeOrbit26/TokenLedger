"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/state-blocks";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <ErrorState
        title="Something went wrong loading this view"
        description="Your analysis drafts remain preserved in local storage. Retry rendering this view or start a fresh workload audit."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button type="button" variant="outline" onClick={reset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Try again
            </Button>
            <Button asChild variant="accent">
              <Link href="/analyze">
                Analyze workload
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
