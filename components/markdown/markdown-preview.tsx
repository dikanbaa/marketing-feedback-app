"use client"

import * as React from "react"
import { marked } from "marked"
import DOMPurify from "dompurify"

import { cn } from "@/lib/utils"

marked.setOptions({
  gfm: true,
  breaks: true,
})

type MarkdownPreviewProps = {
  content?: string
  className?: string
}

type Sanitizer = {
  sanitize: (value: string) => string
}

export function MarkdownPreview({ content = "", className }: MarkdownPreviewProps) {
  const purifier = React.useMemo<Sanitizer | null>(() => {
    if (typeof window === "undefined") {
      return null
    }

    const maybePurify = DOMPurify as unknown

    if (typeof (maybePurify as Sanitizer).sanitize === "function") {
      return maybePurify as Sanitizer
    }

    if (typeof maybePurify === "function") {
      return (maybePurify as (win: Window) => Sanitizer)(window)
    }

    return null
  }, [])

  const [html, setHtml] = React.useState("")

  React.useEffect(() => {
    if (!purifier) {
      setHtml("")
      return
    }

    const raw = marked.parse(content, { gfm: true, breaks: true })
    const parsed = typeof raw === "string" ? raw : ""
    setHtml(purifier.sanitize(parsed))
  }, [content, purifier])

  return (
    <div
      className={cn("prose prose-sm max-w-none dark:prose-invert", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
