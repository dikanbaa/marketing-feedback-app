"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Check, Loader2, MoreVertical, Pencil, Trash2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { IconButton } from "@/components/ui/icon-button"
import { MentionsTextarea } from "@/components/ui/mentions-textarea"

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

type CommentActionsProps = {
  commentId: string
  feedbackId: string
  content: string
  createdAt: Date
  isAuthor: boolean
  isAdmin: boolean
}

export function CommentActions({
  commentId,
  feedbackId,
  content,
  createdAt,
  isAuthor,
  isAdmin,
}: CommentActionsProps) {
  const router = useRouter()
  const [isEditing, setIsEditing] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  const withinEditWindow = Date.now() - new Date(createdAt).getTime() < EDIT_WINDOW_MS
  const canEdit = isAuthor && withinEditWindow
  const canDelete = isAuthor || isAdmin

  if (!canEdit && !canDelete) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label="Comment actions">
            <MoreVertical className="size-4" />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canEdit && (
            <DropdownMenuItem onSelect={() => setIsEditing(true)}>
              <Pencil className="size-4" />
              Edit
            </DropdownMenuItem>
          )}
          {canEdit && canDelete && <DropdownMenuSeparator />}
          {canDelete && (
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {isEditing && (
        <CommentEditForm
          commentId={commentId}
          feedbackId={feedbackId}
          initialContent={content}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false)
            router.refresh()
          }}
        />
      )}

      <CommentDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        commentId={commentId}
        feedbackId={feedbackId}
        content={content}
        onDeleted={() => {
          setDeleteOpen(false)
          router.refresh()
        }}
      />
    </>
  )
}

function CommentEditForm({
  commentId,
  feedbackId,
  initialContent,
  onClose,
  onSaved,
}: {
  commentId: string
  feedbackId: string
  initialContent: string
  onClose: () => void
  onSaved: () => void
}) {
  const [isPending, setIsPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [editedContent, setEditedContent] = React.useState(initialContent)

  const handleSubmit = async () => {
    const trimmed = editedContent.trim()
    if (!trimmed) {
      setError("Comment cannot be empty")
      return
    }
    if (trimmed === initialContent) {
      onClose()
      return
    }

    setIsPending(true)
    setError(null)
    try {
      const res = await fetch(`/api/feedback/${feedbackId}/comments/${commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (data.error === "edit_window_expired") {
          setError("The 24-hour edit window has expired")
        } else {
          setError("Failed to update comment")
        }
        return
      }
      onSaved()
    } catch {
      setError("Failed to update comment")
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="mt-2 space-y-2">
      <MentionsTextarea
        name="content"
        value={editedContent}
        onChange={(value) => setEditedContent(value)}
        minHeight={72}
        required
        disabled={isPending}
        className="text-sm"
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" disabled={isPending} onClick={handleSubmit} className="gap-1.5">
          {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
          {isPending ? "Saving..." : "Save"}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={isPending} onClick={onClose} className="gap-1.5">
          <X className="size-3.5" />
          Cancel
        </Button>
      </div>
    </div>
  )
}

function CommentDeleteDialog({
  open,
  onOpenChange,
  commentId,
  feedbackId,
  content,
  onDeleted,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  commentId: string
  feedbackId: string
  content: string
  onDeleted: () => void
}) {
  const [isPending, setIsPending] = React.useState(false)

  const handleDelete = async () => {
    setIsPending(true)
    try {
      const res = await fetch(`/api/feedback/${feedbackId}/comments/${commentId}`, {
        method: "DELETE",
      })
      if (res.ok) {
        onDeleted()
      }
    } catch {
      /* network error — dialog stays open */
    } finally {
      setIsPending(false)
    }
  }

  const preview = content.length > 120 ? content.slice(0, 120) + "..." : content

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            Delete comment?
          </DialogTitle>
          <DialogDescription>
            This will permanently delete this comment. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <p className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm text-foreground">
          {preview}
        </p>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" disabled={isPending} onClick={handleDelete}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            {isPending ? "Deleting..." : "Delete comment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
