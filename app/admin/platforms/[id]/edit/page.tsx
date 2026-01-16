import Link from "next/link";
import { notFound } from "next/navigation";

import { deletePlatform, updatePlatform } from "@/app/admin/platforms/actions";
import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const dynamic = "force-dynamic";

export default async function EditPlatformPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const platform = await prisma.platform.findUnique({ where: { id } });
  if (!platform) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Edit platform</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Update platform details. Deleting a platform will remove all its feedback.
        </p>
      </div>

      {error ? (
        <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {error === "conflict"
            ? "That slug is already in use."
            : "Please check the fields and try again."}
        </div>
      ) : null}

      <form
        action={async (formData) => {
          "use server";
          await updatePlatform(platform.id, formData);
        }}
        className="space-y-4"
      >
        <div className="space-y-2">
          <label className="text-sm font-medium">Name</label>
          <Input name="name" defaultValue={platform.name} required />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Slug</label>
          <Input name="slug" defaultValue={platform.slug} required />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Description</label>
          <Textarea name="description" defaultValue={platform.description ?? ""} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Color (optional)</label>
          <Input name="color" defaultValue={platform.color ?? ""} />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save</Button>
          <Button asChild type="button" variant="secondary">
            <Link href="/admin/platforms">Back</Link>
          </Button>
        </div>
      </form>

      <form
        action={async () => {
          "use server";
          await deletePlatform(platform.id);
        }}
      >
        <Button type="submit" variant="destructive">
          Delete platform
        </Button>
      </form>
    </div>
  );
}

