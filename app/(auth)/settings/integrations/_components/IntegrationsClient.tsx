"use client";

import * as React from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

import { EmptyState } from "./EmptyState";
import { MintDialog } from "./MintDialog";
import { TokenList } from "./TokenList";
import type { SerializedToken } from "./TokenCard";

export function IntegrationsClient({
  tokens,
}: {
  tokens: SerializedToken[];
}) {
  const [mintOpen, setMintOpen] = React.useState(false);
  const hasTokens = tokens.length > 0;

  return (
    <>
      <div data-slot="integrations-header-actions" className="flex justify-end">
        {hasTokens ? (
          <Button
            type="button"
            data-testid="integrations-generate-token"
            onClick={() => setMintOpen(true)}
          >
            <Plus className="size-4" aria-hidden />
            Generate Token
          </Button>
        ) : null}
      </div>

      {hasTokens ? (
        <TokenList tokens={tokens} onGenerate={() => setMintOpen(true)} />
      ) : (
        <EmptyState onGenerate={() => setMintOpen(true)} />
      )}

      <MintDialog
        open={mintOpen}
        onOpenChange={setMintOpen}
        hasExistingTokens={hasTokens}
      />
    </>
  );
}
