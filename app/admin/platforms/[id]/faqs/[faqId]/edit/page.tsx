import Link from "next/link"
import { notFound } from "next/navigation"

import { updatePlatformFaq } from "../../actions"
import { requireAdmin } from "@/lib/authz"
import { prisma } from "@/lib/db"
import { MarkdownEditor } from "@/components/markdown/markdown-editor"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Edit FAQ",
}

export default async function EditPlatformFaqPage(props: {
  params: Promise<{ id: string; faqId: string }>
  searchParams: Promise<{ error?: string }>
}) {
  await requireAdmin()
  const { id, faqId } = await props.params
  const { error } = await props.searchParams

  const [platform, faq] = await Promise.all([
    prisma.platform.findUnique({
      where: { id },
      select: { id: true, name: true, slug: true },
    }),
    prisma.platformFaq.findFirst({
      where: { id: faqId, platformId: id },
      select: { id: true, question: true, answer: true },
    }),
  ])

  if (!platform || !faq) notFound()

  const errorMessage =
    error === "invalid" ? "Enter a question and answer for the FAQ." : null

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Edit FAQ for {platform.name}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Update the FAQ displayed on the platform page.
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
          await updatePlatformFaq(platform.id, faq.id, formData)
        }}
        className="space-y-4"
      >
        <div className="space-y-2">
          <label className="text-sm font-medium">Question</label>
          <Input name="question" defaultValue={faq.question} required />
        </div>
        <MarkdownEditor
          name="answer"
          label="Answer"
          defaultValue={faq.answer}
          rows={8}
          required
          description="Supports Markdown."
          previewClassName="prose-a:text-primary prose-p:leading-relaxed"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save changes</Button>
          <Button asChild type="button" variant="secondary">
            <Link href={`/admin/platforms/${platform.id}/faqs`}>Back</Link>
          </Button>
          <Button asChild type="button" variant="secondary">
            <Link href={`/platforms/${platform.slug}`}>View platform</Link>
          </Button>
        </div>
      </form>
    </div>
  )
}
