"use client"

import * as React from "react"
import { AlertTriangle, Pencil, Plus, Tag, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type LabelManagerProps = {
  feedbackId: string
  platformId: string
  labels: { id: string; name: string; color: string }[]
  availableLabels: {
    id: string
    name: string
    color: string
    description?: string | null
  }[]
  addLabelAction: (input: {
    feedbackId: string
    labelId: string
  }) => Promise<void>
  removeLabelAction: (input: {
    feedbackId: string
    labelId: string
  }) => Promise<void>
  createLabelAction: (input: {
    feedbackId: string
    name: string
    color: string
    description?: string
    assignToFeedback?: boolean
  }) => Promise<void>
  updateLabelAction: (input: {
    feedbackId: string
    labelId: string
    name: string
    color: string
    description?: string
  }) => Promise<void>
  deleteLabelAction: (input: {
    feedbackId: string
    labelId: string
  }) => Promise<void>
}

export function LabelManager({
  feedbackId,
  labels,
  availableLabels,
  addLabelAction,
  removeLabelAction,
  createLabelAction,
  updateLabelAction,
  deleteLabelAction,
}: LabelManagerProps) {
  const [removePending, startRemoveTransition] = React.useTransition()
  const [addPending, startAddTransition] = React.useTransition()

  const [createOpen, setCreateOpen] = React.useState(false)
  const [createName, setCreateName] = React.useState("")
  const [createColor, setCreateColor] = React.useState("#6b7280")
  const [createDescription, setCreateDescription] = React.useState("")
  const [createAssign, setCreateAssign] = React.useState(true)
  const [createPending, startCreateTransition] = React.useTransition()

  const [editOpen, setEditOpen] = React.useState(false)
  const [editLabel, setEditLabel] = React.useState<{
    id: string
    name: string
    color: string
    description?: string | null
  } | null>(null)
  const [editName, setEditName] = React.useState("")
  const [editColor, setEditColor] = React.useState("")
  const [editDescription, setEditDescription] = React.useState("")
  const [editPending, startEditTransition] = React.useTransition()

  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deleteLabel, setDeleteLabel] = React.useState<{
    id: string
    name: string
  } | null>(null)
  const [deletePending, startDeleteTransition] = React.useTransition()

  const assignedIds = new Set(labels.map((l) => l.id))
  const unassigned = availableLabels.filter((l) => !assignedIds.has(l.id))

  function handleOpenCreate() {
    setCreateName("")
    setCreateColor("#6b7280")
    setCreateDescription("")
    setCreateAssign(true)
    setCreateOpen(true)
  }

  function handleCreate() {
    if (!createName.trim()) return
    startCreateTransition(async () => {
      await createLabelAction({
        feedbackId,
        name: createName.trim(),
        color: createColor,
        description: createDescription.trim() || undefined,
        assignToFeedback: createAssign,
      })
      setCreateOpen(false)
    })
  }

  function handleOpenEdit(label: {
    id: string
    name: string
    color: string
    description?: string | null
  }) {
    setEditLabel(label)
    setEditName(label.name)
    setEditColor(label.color)
    setEditDescription(label.description ?? "")
    setEditOpen(true)
  }

  function handleEdit() {
    if (!editLabel || !editName.trim()) return
    startEditTransition(async () => {
      await updateLabelAction({
        feedbackId,
        labelId: editLabel.id,
        name: editName.trim(),
        color: editColor,
        description: editDescription.trim() || undefined,
      })
      setEditOpen(false)
    })
  }

  function handleOpenDelete(label: { id: string; name: string }) {
    setDeleteLabel(label)
    setDeleteOpen(true)
  }

  function handleDelete() {
    if (!deleteLabel) return
    startDeleteTransition(async () => {
      await deleteLabelAction({
        feedbackId,
        labelId: deleteLabel.id,
      })
      setDeleteOpen(false)
      setEditOpen(false)
    })
  }

  function findFullLabel(labelId: string) {
    return availableLabels.find((l) => l.id === labelId) ?? null
  }

  return (
    <>
      <div className="rounded-xl border bg-card p-6">
        <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          <Tag className="h-4 w-4" />
          Labels
        </h2>

        <div className="space-y-4">
          {labels.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {labels.map((label) => (
                <span
                  key={label.id}
                  className="group inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
                  style={{
                    borderColor: `${label.color}40`,
                    backgroundColor: `${label.color}15`,
                    color: label.color,
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: label.color }}
                  />
                  {label.name}
                  <button
                    type="button"
                    disabled={removePending}
                    className="ml-0.5 rounded-full p-0.5 transition-colors hover:bg-black/10"
                    onClick={() => {
                      startRemoveTransition(async () => {
                        await removeLabelAction({
                          feedbackId,
                          labelId: label.id,
                        })
                      })
                    }}
                  >
                    <X className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                  </button>
                  <button
                    type="button"
                    className="rounded-full p-0.5 transition-colors hover:bg-black/10"
                    onClick={() => {
                      const full = findFullLabel(label.id)
                      if (full) handleOpenEdit(full)
                    }}
                  >
                    <Pencil className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No labels assigned.</p>
          )}

          {unassigned.length > 0 ? (
            <form
              action={async (formData) => {
                const labelId = String(formData.get("labelId") ?? "")
                startAddTransition(async () => {
                  await addLabelAction({ feedbackId, labelId })
                })
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="min-w-[180px] space-y-2">
                <label
                  htmlFor="labelId"
                  className="text-sm font-medium text-foreground"
                >
                  Add label
                </label>
                <select
                  id="labelId"
                  name="labelId"
                  defaultValue={unassigned[0].id}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {unassigned.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" size="sm" className="gap-2" disabled={addPending}>
                <Tag className="h-4 w-4" />
                {addPending ? "Adding..." : "Add"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={handleOpenCreate}
              >
                <Plus className="h-4 w-4" />
                Create new
              </Button>
            </form>
          ) : availableLabels.length === 0 ? (
            <div className="flex items-center gap-3">
              <p className="text-sm text-muted-foreground">
                No labels exist for this platform yet.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={handleOpenCreate}
              >
                <Plus className="h-4 w-4" />
                Create new
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={handleOpenCreate}
            >
              <Plus className="h-4 w-4" />
              Create new
            </Button>
          )}
        </div>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Label</DialogTitle>
            <DialogDescription>
              Create a new label for this platform. It will be available for all
              feedback items.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label
                htmlFor="create-name"
                className="text-sm font-medium text-foreground"
              >
                Name
              </label>
              <Input
                id="create-name"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g. Bug, Feature, UX"
                required
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="create-color"
                className="text-sm font-medium text-foreground"
              >
                Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="create-color"
                  type="color"
                  value={createColor}
                  onChange={(e) => setCreateColor(e.target.value)}
                  className="h-10 w-10 cursor-pointer rounded border border-input bg-transparent p-0.5"
                />
                <span className="text-sm text-muted-foreground">
                  {createColor}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="create-description"
                className="text-sm font-medium text-foreground"
              >
                Description{" "}
                <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="create-description"
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="Short description of what this label means"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={createAssign}
                onChange={(e) => setCreateAssign(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              Assign to this feedback
            </label>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              disabled={createPending || !createName.trim()}
              onClick={handleCreate}
            >
              {createPending ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Label</DialogTitle>
            <DialogDescription>
              Changes will apply to all feedback items with this label.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label
                htmlFor="edit-name"
                className="text-sm font-medium text-foreground"
              >
                Name
              </label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-color"
                className="text-sm font-medium text-foreground"
              >
                Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="edit-color"
                  type="color"
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  className="h-10 w-10 cursor-pointer rounded border border-input bg-transparent p-0.5"
                />
                <span className="text-sm text-muted-foreground">
                  {editColor}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="edit-description"
                className="text-sm font-medium text-foreground"
              >
                Description{" "}
                <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="edit-description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="mr-auto gap-1.5"
              onClick={() => {
                if (editLabel) handleOpenDelete(editLabel)
              }}
            >
              <Trash2 className="h-4 w-4" />
              Delete Label
            </Button>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              disabled={editPending || !editName.trim()}
              onClick={handleEdit}
            >
              {editPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-destructive" />
              Delete Label?
            </DialogTitle>
            <DialogDescription>
              This will permanently delete the label and remove it from all
              feedback items.
            </DialogDescription>
          </DialogHeader>

          {deleteLabel && (
            <p className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm text-foreground">
              {deleteLabel.name}
            </p>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={deletePending}
              onClick={handleDelete}
            >
              <Trash2 className="h-4 w-4" />
              {deletePending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
