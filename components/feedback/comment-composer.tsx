"use client"

import * as React from "react"

import { ScreenshotUpload, MAX_SCREENSHOT_TOTAL_SIZE } from "@/components/feedback/screenshot-upload"
import { Button } from "@/components/ui/button"
import { ErrorMessage } from "@/components/ui/error-message"
import { MentionsTextarea } from "@/components/ui/mentions-textarea"

const MAX_SCREENSHOT_TOTAL_MB = Math.round(
  MAX_SCREENSHOT_TOTAL_SIZE / (1024 * 1024)
)

function getCommentSubmitError(error: unknown) {
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    if (message.includes("body exceeded") || message.includes("body size limit")) {
      return `Your comment is too large. Please keep screenshots under ${MAX_SCREENSHOT_TOTAL_MB}MB total.`
    }
  }
  return "Unable to post comment right now. Please try again."
}

function isNextRedirectError(error: unknown) {
  if (!error || typeof error !== "object") return false
  const digest = (error as { digest?: unknown }).digest
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")
}

export function CommentComposer({
  feedbackId,
  onSubmit,
  showOfficialToggle = false,
  screenshotKeyPrefix = "comment-screenshots",
}: {
  feedbackId: string
  onSubmit: (formData: FormData) => Promise<void>
  showOfficialToggle?: boolean
  screenshotKeyPrefix?: string
}) {
  const [isPending, setIsPending] = React.useState(false)
  const formRef = React.useRef<HTMLFormElement>(null)
  const screenshotsRef = React.useRef<File[]>([])
  const [formKey, setFormKey] = React.useState(0)
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        setSubmitError(null)
        const totalSize = screenshotsRef.current.reduce(
          (sum, file) => sum + file.size,
          0
        )
        if (totalSize > MAX_SCREENSHOT_TOTAL_SIZE) {
          setSubmitError(
            `Screenshots total size must be under ${MAX_SCREENSHOT_TOTAL_MB}MB.`
          )
          return
        }
        screenshotsRef.current.forEach((file) => {
          formData.append("screenshots", file)
        })
        setIsPending(true)
        try {
          await onSubmit(formData)
          formRef.current?.reset()
          screenshotsRef.current = []
          setFormKey((prev) => prev + 1)
        } catch (error) {
          if (isNextRedirectError(error)) {
            throw error
          }
          setSubmitError(getCommentSubmitError(error))
        } finally {
          setIsPending(false)
        }
      }}
      className="space-y-4"
    >
      <input type="hidden" name="feedbackId" value={feedbackId} />
      {submitError ? <ErrorMessage>{submitError}</ErrorMessage> : null}
      <MentionsTextarea
        key={formKey}
        name="content"
        placeholder="Share your thoughts..."
        minHeight={96}
        className="transition-shadow focus-within:shadow-md focus-within:shadow-primary/5"
        required
        disabled={isPending}
      />
      <ScreenshotUpload
        key={`${screenshotKeyPrefix}-${formKey}`}
        onChange={(files) => {
          screenshotsRef.current = files
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showOfficialToggle ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              name="isOfficial"
              className="h-4 w-4 rounded border-input accent-primary"
              disabled={isPending}
            />
            Mark as official response
          </label>
        ) : (
          <div />
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Posting..." : "Post comment"}
        </Button>
      </div>
    </form>
  )
}
