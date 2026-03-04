import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { ReopenRequestsAdmin } from "./reopen-requests-admin";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Reopen Requests",
};

export default async function AdminReopenRequestsPage() {
  await requireAdmin();

  const reopenRequests = await prisma.reopenRequest.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "desc" },
    include: {
      feedback: {
        select: {
          id: true,
          title: true,
          status: true,
          platform: { select: { name: true, slug: true } },
        },
      },
      requester: { select: { name: true, email: true } },
    },
  });

  return <ReopenRequestsAdmin requests={reopenRequests} />;
}
