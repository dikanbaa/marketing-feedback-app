import { notFound } from "next/navigation";

import { getSession } from "@/lib/authz";
import { getPlatformBySlug } from "@/lib/platforms/queries";
import { getPublicRoadmapForPlatform } from "@/lib/roadmap/queries";
import { PageHeader } from "@/components/ui/page-header";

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
  void session; // session available for future use (e.g. vote state)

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

      <RoadmapView releases={releases} />
    </div>
  );
}