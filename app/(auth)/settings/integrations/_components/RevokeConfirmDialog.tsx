"use client";

import * as React from "react";
import { ShieldX } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function RevokeConfirmDialog({
  open,
  onOpenChange,
  tokenId,
  tokenName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokenId: string;
  tokenName: string;
}) {
  const [isPending, startTransition] = React.useTransition();

  const handleConfirm = () => {
    startTransition(async () => {
      // TODO(T27): replace this stub with the revokeTokenAction server action.
      await new Promise((resolve) => setTimeout(resolve, 250));
      toast.message(`Revoke flow lands in T27 (token: ${tokenId})`);
      onOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" role="alertdialog">
        <DialogHeader>
          <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldX className="size-5" aria-hidden />
          </div>
          <DialogTitle className="pt-2">Revoke this token?</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">
              {tokenName}
            </span>{" "}
            will stop working immediately. Any AI assistant using it will lose
            access. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirm}
            disabled={isPending}
          >
            {isPending ? "Revoking…" : "Revoke token"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
