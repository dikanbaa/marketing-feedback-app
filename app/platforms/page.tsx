import Link from "next/link";

import { prisma } from "@/lib/db";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PlatformsList } from "./platforms-list";

export const dynamic = "force-dynamic";

export default async function PlatformsPage() {
  const platforms = await prisma.platform.findMany({
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Platforms</h1>
        <p className="text-muted-foreground">
          Pick a platform to browse feedback and ideas, or submit your own.
        </p>
      </div>

      {platforms.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <p className="text-muted-foreground">
            No platforms yet. An admin can create one in{" "}
            <Link className="text-primary underline underline-offset-4" href="/admin/platforms">
              Admin
            </Link>
            .
          </p>
        </div>
      ) : (
        <PlatformsList platforms={platforms} />
      )}
    </div>
  );
}
