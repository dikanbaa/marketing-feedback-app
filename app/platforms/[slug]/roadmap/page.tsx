import { notFound } from "next/navigation";

import { getSession } from "@/lib/authz";
import { getPlatformBySlug } from "@/lib/platforms/queries";
import { getPublicRoadmapForPlatform } from "@/lib/roadmap/queries";
import { PageHeader } from "@/components/ui/page-header";
import { RoadmapEmptyState } from "@/components/roadmap/roadmap-empty-state";

import { RoadmapView } from "./roadmap-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Roadmap",
};

export default async function PublicRoadmapPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;

  // Accessible without login — getSession, NOT requireSession
  const session = await getSession();
  const isAdmin = session?.user.role === "ADMIN";

  const platform = await getPlatformBySlug(slug, {
    id: true,
    name: true,
    slug: true,
  });
  if (!platform) notFound();

  const releases = await getPublicRoadmapForPlatform(platform.id);

  return (
    <div className="container mx-auto space-y-6 px-4 py-8">
      <PageHeader
        title={`${platform.name} Roadmap`}
        description="See what's planned, in progress, and recently shipped."
      />

      {releases.length === 0 ? (
        <RoadmapEmptyState isAdmin={isAdmin} />
      ) : (
        <RoadmapView releases={releases} />
      )}
    </div>
  );
}