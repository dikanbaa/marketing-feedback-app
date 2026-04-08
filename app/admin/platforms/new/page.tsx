import Link from "next/link";

import { createPlatform } from "@/app/admin/platforms/actions";
import { requireAdmin } from "@/lib/authz";
import { Button } from "@/components/ui/button";
import { PlatformFormFields } from "@/components/platforms/platform-form-fields";

export const metadata = {
  title: "New Platform",
};

export default async function NewPlatformPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await props.searchParams;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">New platform</h1>
        <p className="text-sm text-muted-foreground">
          Platforms group feedback by internal tool/product.
        </p>
      </div>

      {error ? (
        <div className="rounded-md border border-border bg-card p-4 text-sm text-foreground">
          {error === "conflict"
            ? "That slug is already in use."
            : "Please check the fields and try again."}
        </div>
      ) : null}

      <form action={createPlatform} className="space-y-4">
        <PlatformFormFields showColorHelp />

        <div className="flex gap-2">
          <Button type="submit">Create</Button>
          <Button asChild type="button" variant="secondary">
            <Link href="/admin/platforms">Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}

