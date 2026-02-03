import Link from "next/link";

import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { ServiceStatusBadge } from "@/components/platforms/service-status";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdminPlatformsPage() {
  await requireAdmin();

  const platforms = await prisma.platform.findMany({
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Platforms</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Create and edit the platforms that collect feedback.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/platforms/new">New platform</Link>
        </Button>
      </div>

      {platforms.length === 0 ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          No platforms yet. Create your first one.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {platforms.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span>{p.name}</span>
                    {p.color ? (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: p.color }}
                        aria-label={`Color for ${p.name}`}
                      />
                    ) : null}
                  </span>
                  {p.serviceStatus === "OPERATIONAL" ? null : (
                    <ServiceStatusBadge status={p.serviceStatus} />
                  )}
                </CardTitle>
                <CardDescription>{p.description ?? p.slug}</CardDescription>
                <div className="flex gap-2 pt-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/platforms/${p.slug}`}>View</Link>
                  </Button>
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/admin/platforms/${p.id}/edit`}>Edit</Link>
                  </Button>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

