import * as React from "react";
import { AlertTriangle, FileSearch, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600">
        <FileSearch className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-[#0b1526]">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description,
  action,
  className,
}: {
  title?: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center border-red-200 bg-red-50/40 p-8 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-600">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold text-[#0b1526]">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-slate-700">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function LoadingState({
  label = "Calculating optimization model...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Card
      aria-busy="true"
      className={cn(
        "flex flex-col items-center justify-center gap-3 p-10 text-center",
        className,
      )}
    >
      <Loader2
        className="h-6 w-6 animate-spin text-[#0d9488]"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-slate-700">{label}</p>
    </Card>
  );
}
