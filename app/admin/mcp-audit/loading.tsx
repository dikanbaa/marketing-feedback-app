import { PageHeaderSkeleton } from "@/components/ui/page-header-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function McpAuditLoading() {
  return (
    <div className="space-y-8">
      <PageHeaderSkeleton
        titleClassName="h-9 w-64"
        descriptionClassName="h-4 w-96"
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[280px] w-full lg:col-span-3" />
        <Skeleton className="h-[280px] w-full" />
        <Skeleton className="h-[280px] w-full lg:col-span-2" />
      </div>
      <Skeleton className="h-[180px] w-full" />
      <Skeleton className="h-[420px] w-full" />
    </div>
  );
}
