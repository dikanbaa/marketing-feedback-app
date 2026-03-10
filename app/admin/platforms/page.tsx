import Link from "next/link";
import { Tag } from "lucide-react";

import { requireAdmin } from "@/lib/authz";
import { getPlatformsList } from "@/lib/platforms/queries";
import { ServiceStatusBadge } from "@/components/platforms/service-status";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Platforms",
};

export default async function AdminPlatformsPage() {
  await requireAdmin();

  const platforms = await getPlatformsList();

  return (
    <div className="space-y-6">
      <PageHeader
        size="md"
        title="Platforms"
        description="Create and edit the platforms that collect feedback."
        descriptionClassName="text-sm text-zinc-600 dark:text-zinc-400"
        actions={
          <Button asChild>
            <Link href="/admin/platforms/new">New platform</Link>
          </Button>
        }
      />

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
                  <Button asChild size="sm" variant="secondary" className="gap-1.5">
                    <Link href={`/admin/platforms/${p.id}/labels`}>
                      <Tag className="h-3.5 w-3.5" />
                      Labels
                    </Link>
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

