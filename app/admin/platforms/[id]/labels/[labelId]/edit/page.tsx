import Link from "next/link"
import { notFound } from "next/navigation"

import { updateLabel } from "../../actions"
import { requireAdmin } from "@/lib/authz"
import { prisma } from "@/lib/db"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Edit Label",
}

export default async function EditPlatformLabelPage(props: {
  params: Promise<{ id: string; labelId: string }>
  searchParams: Promise<{ error?: string }>
}) {
  await requireAdmin()
  const { id, labelId } = await props.params
  const { error } = await props.searchParams

  const [platform, label] = await Promise.all([
    prisma.platform.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true },
    }),
    prisma.label.findFirst({
      where: { id: labelId, platformId: id },
      select: { id: true, name: true, color: true, description: true },
    }),
  ])

  if (!platform || !label) notFound()

  const errorMessage =
    error === "invalid" ? "Enter a valid label name and hex color." : null

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Edit Label for {platform.name}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Update the label details.
        </p>
      </div>

      {errorMessage ? (
        <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {errorMessage}
        </div>
      ) : null}

      <form
        action={async (formData) => {
          "use server"
          await updateLabel(platform.id, label.id, formData)
        }}
        className="space-y-4"
      >
        <div className="space-y-2">
          <label className="text-sm font-medium">Name</label>
          <Input name="name" defaultValue={label.name} required />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Color</label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              name="color"
              defaultValue={label.color}
              className="h-10 w-14 cursor-pointer rounded-md border border-input bg-background"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Description (optional)</label>
          <Input name="description" defaultValue={label.description ?? ""} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save changes</Button>
          <Button asChild type="button" variant="secondary">
            <Link href={`/admin/platforms/${platform.id}/labels`}>Back</Link>
          </Button>
          <Button asChild type="button" variant="secondary">
            <Link href={`/platforms/${platform.slug}`}>View platform</Link>
          </Button>
        </div>
      </form>
    </div>
  )
}
