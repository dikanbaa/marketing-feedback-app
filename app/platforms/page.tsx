import Link from "next/link";

import { getPlatformsList } from "@/lib/platforms/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PlatformsList } from "./platforms-list";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Platforms",
};

export default async function PlatformsPage() {
  const platforms = await getPlatformsList();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platforms"
        description="Pick a platform to browse feedback and ideas, or submit your own."
      />

      {platforms.length === 0 ? (
        <EmptyState size="md">
          <p className="text-muted-foreground">
            No platforms yet. An admin can create one in{" "}
            <Link className="text-primary underline underline-offset-4" href="/admin/platforms">
              Admin
            </Link>
            .
          </p>
        </EmptyState>
      ) : (
        <PlatformsList platforms={platforms} />
      )}
    </div>
  );
}
