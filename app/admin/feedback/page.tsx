import Link from "next/link";

import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/feedback/status-badge";
import { TypeBadge } from "@/components/feedback/type-badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackListPage() {
  await requireAdmin();

  const feedback = await prisma.feedback.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 100,
    include: {
      platform: { select: { name: true, slug: true } },
      author: { select: { name: true, email: true } },
      duplicateOf: { select: { id: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Feedback</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Review items, update statuses, and merge duplicates.
        </p>
      </div>

      <div className="grid gap-3">
        {feedback.map((f) => (
          <Link key={f.id} href={`/admin/feedback/${f.id}`}>
            <Card className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-3">
                  <span className="line-clamp-1">{f.title}</span>
                  <span className="text-sm font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
                    {f.voteScore}
                  </span>
                </CardTitle>
                <CardDescription className="flex flex-wrap items-center gap-2">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {f.platform.name}
                  </span>
                  <span className="text-zinc-400">•</span>
                  <StatusBadge status={f.status} />
                  <TypeBadge type={f.type} />
                  {f.duplicateOf ? (
                    <>
                      <span className="text-zinc-400">•</span>
                      <span>Duplicate</span>
                    </>
                  ) : null}
                  <span className="text-zinc-400">•</span>
                  <span>
                    {f.author.name ?? f.author.email ?? "Unknown"}
                  </span>
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

