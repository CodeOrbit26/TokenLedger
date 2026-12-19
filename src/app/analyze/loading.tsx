import { Skeleton } from "@/components/ui/skeleton";

export default function AnalyzeLoading() {
  return (
    <div
      className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14"
      aria-busy="true"
      aria-label="Loading workload analyzer"
    >
      <div className="mb-8 space-y-3 border-b border-[var(--border-default)] pb-6">
        <Skeleton className="h-4 w-48 rounded-xs" />
        <Skeleton className="h-9 w-80 max-w-full rounded-sm" />
        <Skeleton className="h-4 w-[520px] max-w-full rounded-xs" />
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full rounded-sm" />
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <Skeleton className="h-24 w-full rounded-md" />
            <Skeleton className="h-72 w-full rounded-md" />
          </div>
          <div className="lg:col-span-4">
            <Skeleton className="h-72 w-full rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
