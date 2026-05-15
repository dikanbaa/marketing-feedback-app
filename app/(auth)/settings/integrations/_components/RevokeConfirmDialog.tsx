"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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

import { revokeTokenAction } from "../_actions";

export function RevokeConfirmDialog({
  open,
  onOpenChange,
  tokenId,
  tokenName,
  onRevoked,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokenId: string;
  tokenName: string;
  onRevoked?: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const handleConfirm = () => {
    startTransition(async () => {
      const result = await revokeTokenAction({ tokenId });
      if (!result.success) {
        toast.error("Couldn’t revoke this token. Please try again.");
        return;
      }
      toast.success("Token revoked. It will stop working immediately.");
      onOpenChange(false);
      onRevoked?.();
      router.refresh();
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
