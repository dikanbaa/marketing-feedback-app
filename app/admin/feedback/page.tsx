import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { AdminExportView } from "./admin-export-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Export Feedback",
};

export default async function AdminFeedbackExportPage() {
  await requireAdmin();

  const platforms = await prisma.platform.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        size="md"
        title="Export Feedback"
        description="Export filtered feedback as structured markdown, optimised for pasting into LLMs like Claude or ChatGPT."
        descriptionClassName="text-sm text-zinc-600 dark:text-zinc-400"
      />
      <AdminExportView platforms={platforms} />
    </div>
  );
}
