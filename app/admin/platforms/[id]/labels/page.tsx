import Link from "next/link"
import { notFound } from "next/navigation"

import { createLabel, deleteLabel } from "./actions"
import { LabelDeleteDialog } from "./label-delete-dialog"
import { requireAdmin } from "@/lib/authz"
import { prisma } from "@/lib/db"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Platform Labels",
}

export default async function PlatformLabelsPage(props: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  await requireAdmin()
  const { id } = await props.params
  const { error } = await props.searchParams

  const platform = await prisma.platform.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true },
  })
  if (!platform) notFound()

  const labels = await prisma.label.findMany({
    where: { platformId: id },
    orderBy: [{ name: "asc" }],
    select: { id: true, name: true, color: true, description: true },
  })

  const errorMessage =
    error === "invalid" ? "Enter a valid label name (2-50 characters) and hex color." : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Labels for {platform.name}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Add and manage labels to categorize feedback.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link href={`/platforms/${platform.slug}`}>View platform</Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link href={`/admin/platforms/${platform.id}/edit`}>
              Platform settings
            </Link>
          </Button>
        </div>
      </div>

      {errorMessage ? (
        <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {errorMessage}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Add Label</CardTitle>
          <CardDescription>
            Create labels to organize and categorize feedback.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={async (formData) => {
              "use server"
              await createLabel(platform.id, formData)
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <label className="text-sm font-medium">Name</label>
              <Input name="name" placeholder="Label name" required />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Color</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  name="color"
                  defaultValue="#6b7280"
                  className="h-10 w-14 cursor-pointer rounded-md border border-input bg-background"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description (optional)</label>
              <Input name="description" placeholder="Brief description" />
            </div>
            <Button type="submit">Add Label</Button>
          </form>
        </CardContent>
      </Card>

      {labels.length === 0 ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          No labels yet. Add the first one above.
        </div>
      ) : (
        <div className="space-y-2">
          {labels.map((label) => {
            const deleteAction = deleteLabel.bind(
              null,
              platform.id,
              label.id
            )

            return (
              <div
                key={label.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: label.color }}
                  />
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {label.name}
                    </p>
                    {label.description ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {label.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/admin/platforms/${platform.id}/labels/${label.id}/edit`}>
                      Edit
                    </Link>
                  </Button>
                  <LabelDeleteDialog
                    name={label.name}
                    onDelete={deleteAction}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
