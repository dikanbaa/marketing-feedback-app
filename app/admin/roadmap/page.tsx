import Link from "next/link";

import { requireAdmin } from "@/lib/authz";
import { getGlobalRoadmapOverview } from "@/lib/roadmap/queries";
import { PageHeader } from "@/components/ui/page-header";
import { FadeIn } from "@/components/ui/animated-container";
import { EmptyState } from "@/components/ui/empty-state";
import { Calendar } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Roadmap",
};

export default async function AdminRoadmapPage() {
  await requireAdmin();

  const overview = await getGlobalRoadmapOverview();

  // Show all platforms so admins can create roadmaps on any of them
  const platformsWithRoadmaps = overview;

  return (
    <div className="space-y-6">
      <PageHeader
        size="md"
        title="Roadmap"
        description="Manage roadmaps across all platforms"
        descriptionClassName="text-sm text-muted-foreground"
      />

      {platformsWithRoadmaps.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No platforms found"
          description="Create a platform first, then come back to set up its roadmap"
          size="md"
        />
      ) : (
        <div className="space-y-3">
          {platformsWithRoadmaps.map((platform, index) => (
            <FadeIn key={platform.platformId} delay={index * 0.05}>
              <Link
                href={`/admin/roadmap/${platform.platformId}`}
                className="block rounded-lg border border-border bg-card p-4 transition-all hover:shadow-sm"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-foreground">
                      {platform.platformName}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {platform.publishedCount} published,{" "}
                      {platform.draftCount} draft
                      {platform.totalItemCount > 0 &&
                        ` · ${platform.totalItemCount} items`}
                    </p>
                  </div>
                  {platform.lastUpdated && (
                    <div className="text-xs text-muted-foreground">
                      Last updated{" "}
                      {new Date(platform.lastUpdated).toLocaleDateString()}
                    </div>
                  )}
                </div>
              </Link>
            </FadeIn>
          ))}
        </div>
      )}
    </div>
  );
}
