import * as React from "react"

import { MarkdownPreview } from "@/components/markdown/markdown-preview"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

export type FaqListItem = {
  id: string
  question: string
  answer: string
}

export function FaqList({
  faqs,
  renderActions,
  titleClassName,
}: {
  faqs: FaqListItem[]
  renderActions?: (faq: FaqListItem) => React.ReactNode
  titleClassName?: string
}) {
  return (
    <div className="space-y-3">
      {faqs.map((faq) => {
        const actions = renderActions?.(faq)

        return (
          <Card key={faq.id}>
            <CardHeader>
              <CardTitle className={cn(titleClassName)}>
                {faq.question}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <MarkdownPreview
                content={faq.answer}
                className="text-muted-foreground prose-a:text-primary prose-p:leading-relaxed"
              />
            </CardContent>
            {actions ? (
              <CardFooter className="flex flex-wrap gap-2">
                {actions}
              </CardFooter>
            ) : null}
          </Card>
        )
      })}
    </div>
  )
}
