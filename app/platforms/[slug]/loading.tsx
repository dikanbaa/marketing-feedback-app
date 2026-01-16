import { Skeleton } from "@/components/ui/skeleton";

export default function PlatformLoading() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-3 w-3 rounded-full" />
          </div>
          <Skeleton className="h-5 w-72" />
        </div>
        <Skeleton className="h-11 w-40" />
      </div>

      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-xl border bg-card"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="flex">
              {/* Vote section skeleton */}
              <div className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-r py-4">
                <Skeleton className="h-5 w-5" />
                <Skeleton className="h-5 w-6" />
              </div>

              {/* Content skeleton */}
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
                <div className="flex gap-3">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-4 w-8" />
                  <Skeleton className="h-4 w-12" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
