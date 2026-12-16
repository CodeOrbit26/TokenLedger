import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state-blocks";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <EmptyState
        title="Report or page not found"
        description="The requested optimization report may not exist or the link may be incomplete."
        action={
          <Button asChild variant="accent">
            <Link href="/analyze">
              Analyze a new workload
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        }
      />
    </div>
  );
}
