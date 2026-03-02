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

  // Filter platforms that have at least one release
  const platformsWithRoadmaps = overview.filter(
    (p) => p.draftCount > 0 || p.publishedCount > 0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        size="md"
        title="Roadmap"
        description="Manage roadmaps across all platforms"
        descriptionClassName="text-sm text-zinc-600 dark:text-zinc-400"
      />

      {platformsWithRoadmaps.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No roadmaps yet"
          description="Create your first roadmap release on a platform page"
          size="md"
        />
      ) : (
        <div className="space-y-3">
          {platformsWithRoadmaps.map((platform, index) => (
            <FadeIn key={platform.platformId} delay={index * 0.05}>
              <Link
                href={`/admin/roadmap/${platform.platformId}`}
                className="block rounded-lg border border-zinc-200 bg-white p-4 transition-all hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {platform.platformName}
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {platform.publishedCount} published,{" "}
                      {platform.draftCount} draft
                      {platform.totalItemCount > 0 &&
                        ` · ${platform.totalItemCount} items`}
                    </p>
                  </div>
                  {platform.lastUpdated && (
                    <div className="text-xs text-zinc-500 dark:text-zinc-500">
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
