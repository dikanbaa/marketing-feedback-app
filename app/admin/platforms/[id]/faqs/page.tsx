import Link from "next/link"
import { notFound } from "next/navigation"

import { createPlatformFaq, deletePlatformFaq } from "./actions"
import { FaqDeleteDialog } from "./faq-delete-dialog"
import { requireAdmin } from "@/lib/authz"
import { prisma } from "@/lib/db"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { MarkdownEditor } from "@/components/markdown/markdown-editor"
import { MarkdownPreview } from "@/components/markdown/markdown-preview"

export const dynamic = "force-dynamic"

export default async function PlatformFaqsPage(props: {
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

  const faqs = await prisma.platformFaq.findMany({
    where: { platformId: id },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, question: true, answer: true },
  })

  const errorMessage =
    error === "invalid" ? "Enter a question and answer for the FAQ." : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            FAQs for {platform.name}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Add and update platform FAQs shown to users.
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
          <CardTitle>Add FAQ</CardTitle>
          <CardDescription>
            Share quick answers for common questions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={async (formData) => {
              "use server"
              await createPlatformFaq(platform.id, formData)
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <label className="text-sm font-medium">Question</label>
              <Input name="question" placeholder="Question" required />
            </div>
            <MarkdownEditor
              name="answer"
              label="Answer"
              placeholder="Answer"
              rows={6}
              required
              description="Supports Markdown."
              previewClassName="prose-a:text-primary prose-p:leading-relaxed"
            />
            <Button type="submit">Add FAQ</Button>
          </form>
        </CardContent>
      </Card>

      {faqs.length === 0 ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          No FAQs yet. Add the first one above.
        </div>
      ) : (
        <div className="space-y-3">
          {faqs.map((faq) => {
            const deleteAction = deletePlatformFaq.bind(
              null,
              platform.id,
              faq.id
            )

            return (
              <Card key={faq.id}>
                <CardHeader>
                  <CardTitle className="text-base">{faq.question}</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <MarkdownPreview
                    content={faq.answer}
                    className="text-muted-foreground prose-a:text-primary prose-p:leading-relaxed"
                  />
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/admin/platforms/${platform.id}/faqs/${faq.id}/edit`}>
                      Edit
                    </Link>
                  </Button>
                  <FaqDeleteDialog
                    question={faq.question}
                    onDelete={deleteAction}
                  />
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
