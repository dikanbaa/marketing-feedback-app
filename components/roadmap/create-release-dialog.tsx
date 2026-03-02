"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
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
import { createReleaseSchema } from "@/lib/validations/schemas";
import { createRelease } from "@/app/admin/roadmap/actions";

interface CreateReleaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  platformId: string;
}

export function CreateReleaseDialog({
  open,
  onOpenChange,
  platformId,
}: CreateReleaseDialogProps) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [targetDate, setTargetDate] = React.useState("");
  const [isPending, setIsPending] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  function resetForm() {
    setName("");
    setDescription("");
    setTargetDate("");
    setErrors({});
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) resetForm();
    onOpenChange(nextOpen);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      targetDate: targetDate
        ? new Date(targetDate).toISOString()
        : undefined,
      platformId,
    };

    const result = createReleaseSchema.safeParse(payload);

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
      formData.set("name", result.data.name);
      formData.set("platformId", result.data.platformId);
      if (result.data.description) {
        formData.set("description", result.data.description);
      }
      if (result.data.targetDate) {
        formData.set("targetDate", result.data.targetDate);
      }

      await createRelease(formData);
      toast.success("Release created");
      handleOpenChange(false);
    } catch {
      toast.error("Failed to create release");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create release</DialogTitle>
          <DialogDescription>
            Add a new release to your roadmap.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="release-name" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="release-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="v2.1 — Performance & Polish"
              maxLength={100}
              required
              aria-invalid={!!errors.name}
              disabled={isPending}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="release-description"
              className="text-sm font-medium"
            >
              Description
            </label>
            <Textarea
              id="release-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's included in this release?"
              maxLength={500}
              rows={3}
              disabled={isPending}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description}</p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="release-target-date"
              className="text-sm font-medium"
            >
              Target date
            </label>
            <Input
              id="release-target-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              disabled={isPending}
            />
            {errors.targetDate && (
              <p className="text-xs text-destructive">{errors.targetDate}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="animate-spin" />}
              Create release
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
