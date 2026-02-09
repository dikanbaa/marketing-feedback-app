import { Skeleton } from "@/components/ui/skeleton";

export default function AdminFeedbackDetailLoading() {
  return (
    <div className="space-y-8">
      {/* Back link */}
      <Skeleton className="h-5 w-36" />

      {/* Header */}
      <div className="space-y-4">
        <Skeleton className="h-9 w-3/4" />

        {/* Meta badges */}
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>

        {/* Copy Issue ID button */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-32 rounded-md" />
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-5 w-36" />
        </div>
      </div>

      {/* Description card */}
      <div className="rounded-xl border bg-card p-6">
        <Skeleton className="mb-3 h-4 w-24" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>

      {/* Discussion card */}
      <div className="rounded-xl border bg-card p-6">
        <div className="mb-5 flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-5 w-6 rounded-full" />
        </div>

        <div className="space-y-6">
          {/* Comment composer placeholder */}
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-lg" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-32 rounded-md" />
            </div>
          </div>

          {/* Comment placeholders */}
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Upvotes card */}
      <div className="rounded-xl border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-4 w-16" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background/50 p-3"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
          ))}
        </div>
      </div>

      {/* Update Status card */}
      <div className="rounded-xl border bg-card p-6">
        <Skeleton className="mb-5 h-4 w-24" />
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[180px] space-y-2">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-10 w-32 rounded-md" />
            <Skeleton className="h-10 w-36 rounded-md" />
          </div>
        </div>
      </div>

      {/* Duplicate Management card */}
      <div className="rounded-xl border bg-card p-6">
        <Skeleton className="mb-5 h-4 w-40" />

        <div className="space-y-6">
          <Skeleton className="h-4 w-72" />

          <div className="border-t pt-6">
            <div className="space-y-4">
              <Skeleton className="h-4 w-40" />
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-10 w-64 max-w-xs rounded-md" />
                <Skeleton className="h-10 w-40 rounded-md" />
              </div>
              <Skeleton className="h-3 w-80" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
