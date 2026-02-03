"use client"

import { AlertTriangle, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

type FaqDeleteDialogProps = {
  question: string
  onDelete: () => Promise<void>
}

export function FaqDeleteDialog({
  question,
  onDelete,
}: FaqDeleteDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="destructive">
          <Trash2 />
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            Delete FAQ?
          </DialogTitle>
          <DialogDescription>
            This will permanently delete the FAQ and remove it from the platform.
          </DialogDescription>
        </DialogHeader>
        <p className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm text-foreground">
          {question}
        </p>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <form action={onDelete}>
            <Button type="submit" variant="destructive">
              <Trash2 />
              Delete FAQ
            </Button>
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
