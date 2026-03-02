import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

/* -------------------------------------------------------------------------- */
/*  ReleaseColumnSkeleton                                                      */
/* -------------------------------------------------------------------------- */

export function ReleaseColumnSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full min-w-80 w-80 flex-col rounded-xl border",
        "bg-card/50 backdrop-blur-sm",
        className
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "flex items-start gap-2 rounded-t-xl border-b px-3 py-3",
          "backdrop-blur-xl",
          "bg-[var(--roadmap-glass-bg)]",
          "border-[var(--roadmap-glass-border)]"
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {/* Title */}
            <Skeleton className="h-5 w-32" />
            {/* Badge */}
            <Skeleton className="h-5 w-8 rounded-full" />
          </div>
          {/* Date */}
          <Skeleton className="mt-1.5 h-4 w-20" />
        </div>
      </div>

      {/* Body — skeleton cards */}
      <div className="flex-1 px-3 py-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg opacity-60" />
        </div>
      </div>

      {/* Progress bar placeholder */}
      <div className="px-3 pb-3">
        <div className="flex items-center justify-between mb-1.5">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-3 w-8" />
        </div>
        <Skeleton className="h-1.5 w-full rounded-full" />
      </div>
    </div>
  );
}
