import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Metadata } from "next";

import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getRoadmapForPlatform } from "@/lib/roadmap/queries";
import type { RoadmapReleaseWithItems } from "@/lib/roadmap/types";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";

import { RoadmapEditor } from "./roadmap-editor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit Roadmap",
};

export default async function PlatformRoadmapPage(props: {
  params: Promise<{ platformId: string }>;
}) {
  await requireAdmin();
  const { platformId } = await props.params;

  const platform = await prisma.platform.findUnique({
    where: { id: platformId },
    select: { id: true, name: true, slug: true },
  });
  if (!platform) notFound();

  const releases = await getRoadmapForPlatform(platformId);

  /* ---- Inline server actions with proper types ---- */

  async function handleRemoveItem(itemId: string) {
    "use server";
    await requireAdmin();
    await prisma.roadmapItem.delete({ where: { id: itemId } });
    revalidatePath("/admin/roadmap");
    revalidatePath(`/admin/roadmap/${platformId}`);
  }

  async function handleToggleVisibility(itemId: string) {
    "use server";
    await requireAdmin();
    const item = await prisma.roadmapItem.findUnique({
      where: { id: itemId },
      select: { isVisible: true },
    });
    if (!item) return;
    await prisma.roadmapItem.update({
      where: { id: itemId },
      data: { isVisible: !item.isVisible },
    });
    revalidatePath("/admin/roadmap");
    revalidatePath(`/admin/roadmap/${platformId}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        size="md"
        title={`${platform.name} Roadmap`}
        description="Manage releases and roadmap items for this platform"
        descriptionClassName="text-sm text-zinc-600 dark:text-zinc-400"
        actions={
          <Button asChild size="sm" variant="secondary">
            <Link href="/admin/roadmap">All Platforms</Link>
          </Button>
        }
      />

      <RoadmapEditor
        platformId={platform.id}
        platformName={platform.name}
        releases={releases as RoadmapReleaseWithItems[]}
        onRemoveItem={handleRemoveItem}
        onToggleItemVisibility={handleToggleVisibility}
      />
    </div>
  );
}
