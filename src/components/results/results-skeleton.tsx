import { Skeleton } from "@/components/ui/skeleton";

export function ResultsSkeleton() {
  return (
    <div
      className="mx-auto max-w-[1280px] space-y-8 px-4 py-10 sm:px-6 sm:py-14"
      aria-busy="true"
      aria-label="Loading cost optimization report"
    >
      <div className="flex flex-col gap-4 border-b border-[var(--border-default)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-5 w-44 rounded-xs" />
          <Skeleton className="h-9 w-80 max-w-full rounded-sm" />
          <Skeleton className="h-4 w-72 max-w-full rounded-xs" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-28 rounded-sm" />
          <Skeleton className="h-8 w-28 rounded-sm" />
          <Skeleton className="h-8 w-28 rounded-sm" />
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5"
          >
            <Skeleton className="h-3.5 w-28 rounded-xs" />
            <Skeleton className="mt-2.5 h-8 w-24 rounded-xs" />
            <Skeleton className="mt-2 h-3 w-32 rounded-xs" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <Skeleton className="h-5 w-52 rounded-xs" />
          <Skeleton className="mt-4 h-[230px] w-full rounded-sm" />
        </div>
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <Skeleton className="h-5 w-52 rounded-xs" />
          <Skeleton className="mt-4 h-[230px] w-full rounded-sm" />
        </div>
      </div>

      <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <Skeleton className="h-5 w-60 rounded-xs" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-14 w-full rounded-xs" />
          <Skeleton className="h-14 w-full rounded-xs" />
        </div>
      </div>
    </div>
  );
}
