"use client"

import * as React from "react"

import { MarkdownPreview } from "./markdown-preview"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type MarkdownEditorProps = {
  name: string
  label: string
  defaultValue?: string
  placeholder?: string
  rows?: number
  required?: boolean
  description?: string
  className?: string
  previewClassName?: string
}

export function MarkdownEditor({
  name,
  label,
  defaultValue,
  placeholder,
  rows = 6,
  required,
  description,
  className,
  previewClassName,
}: MarkdownEditorProps) {
  const [value, setValue] = React.useState(defaultValue ?? "")
  const id = React.useId()
  const trimmedValue = value.trim()

  return (
    <div className={cn("space-y-2", className)}>
      <div className="space-y-1">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {description ? (
          <p className="text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>

      <Tabs defaultValue="write" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="write">Write</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
        <TabsContent value="write" className="mt-2" forceMount>
          <Textarea
            id={id}
            name={name}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={placeholder}
            rows={rows}
            required={required}
            className="min-h-[160px]"
          />
        </TabsContent>
        <TabsContent value="preview" className="mt-2">
          <Card className="border-dashed">
            <CardContent className="p-4">
              {trimmedValue ? (
                <MarkdownPreview
                  content={value}
                  className={previewClassName}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Start writing to see a live preview.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
