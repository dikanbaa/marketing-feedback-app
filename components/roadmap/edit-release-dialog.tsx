"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateReleaseSchema } from "@/lib/validations/schemas";
import { updateRelease, deleteRelease } from "@/app/admin/roadmap/actions";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** Convert a Date or ISO string to YYYY-MM-DD for the native date input. */
function formatDateForInput(date: string | Date | null): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/* -------------------------------------------------------------------------- */
/*  Types                                                                      */
/* -------------------------------------------------------------------------- */

interface EditReleaseDialogProps {
  release: {
    id: string;
    name: string;
    description: string | null;
    targetDate: string | Date | null;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  platformId: string;
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                  */
/* -------------------------------------------------------------------------- */

export function EditReleaseDialog({
  release,
  open,
  onOpenChange,
  platformId: _platformId,
}: EditReleaseDialogProps) {
  const [name, setName] = React.useState(release.name);
  const [description, setDescription] = React.useState(
    release.description ?? ""
  );
  const [targetDate, setTargetDate] = React.useState(
    formatDateForInput(release.targetDate)
  );
  const [isPending, setIsPending] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  /* Re-sync local state when the release prop changes (e.g. different
     release selected while dialog stays mounted). */
  React.useEffect(() => {
    setName(release.name);
    setDescription(release.description ?? "");
    setTargetDate(formatDateForInput(release.targetDate));
    setErrors({});
  }, [release.id, release.name, release.description, release.targetDate]);

  /* ---- Save ---- */

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const payload = {
      releaseId: release.id,
      name: name.trim(),
      description: description.trim() || null,
      targetDate: targetDate
        ? new Date(targetDate).toISOString()
        : null,
    };

    const result = updateReleaseSchema.safeParse(payload);

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0]?.toString();
        if (key) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setIsPending(true);

    try {
      const formData = new FormData();
      formData.set("releaseId", result.data.releaseId);
      if (result.data.name !== undefined) {
        formData.set("name", result.data.name);
      }
      /* For nullable fields: omitting the field from FormData causes
         formData.get() to return null on the server, which the schema
         accepts via .nullable() and the handler interprets as "clear". */
      if (result.data.description !== undefined && result.data.description !== null) {
        formData.set("description", result.data.description);
      }
      if (result.data.targetDate !== undefined && result.data.targetDate !== null) {
        formData.set("targetDate", result.data.targetDate);
      }

      await updateRelease(release.id, formData);
      toast.success("Release updated");
      onOpenChange(false);
    } catch {
      toast.error("Failed to update release");
    } finally {
      setIsPending(false);
    }
  }

  /* ---- Delete ---- */

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete "${release.name}"? This will remove the release and all its items. This cannot be undone.`
    );
    if (!confirmed) return;

    setIsDeleting(true);

    try {
      await deleteRelease(release.id);
      toast.success("Release deleted");
      onOpenChange(false);
    } catch {
      toast.error("Failed to delete release");
    } finally {
      setIsDeleting(false);
    }
  }

  const busy = isPending || isDeleting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit release</DialogTitle>
          <DialogDescription>
            Update release details or remove it from the roadmap.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="edit-release-name" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="edit-release-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="v2.1 — Performance & Polish"
              maxLength={100}
              required
              aria-invalid={!!errors.name}
              disabled={busy}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="edit-release-description"
              className="text-sm font-medium"
            >
              Description
            </label>
            <Textarea
              id="edit-release-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's included in this release?"
              maxLength={500}
              rows={3}
              disabled={busy}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description}</p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="edit-release-target-date"
              className="text-sm font-medium"
            >
              Target date
            </label>
            <Input
              id="edit-release-target-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              disabled={busy}
            />
            {errors.targetDate && (
              <p className="text-xs text-destructive">{errors.targetDate}</p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={busy}
            >
              {isDeleting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              Delete release
            </Button>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {isPending && <Loader2 className="animate-spin" />}
                Save changes
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
