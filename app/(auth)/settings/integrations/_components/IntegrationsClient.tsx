"use client";

import * as React from "react";
import { ChevronDown, Plug, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";

import { EmptyState } from "./EmptyState";
import { MintDialog } from "./MintDialog";
import { SetupGuide } from "./SetupGuide";
import { TokenList } from "./TokenList";
import type { SerializedToken } from "./TokenCard";

export function IntegrationsClient({
  tokens,
  baseUrl,
}: {
  tokens: SerializedToken[];
  baseUrl: string;
}) {
  const [mintOpen, setMintOpen] = React.useState(false);
  const hasTokens = tokens.length > 0;

  const handleGenerate = React.useCallback(() => setMintOpen(true), []);

  return (
    <>
      <div data-slot="integrations-header-actions" className="flex justify-end">
        {hasTokens ? (
          <Button
            type="button"
            data-testid="integrations-generate-token"
            onClick={handleGenerate}
          >
            <Plus className="size-4" aria-hidden />
            Generate Token
          </Button>
        ) : null}
      </div>

      {hasTokens ? (
        <>
          <TokenList tokens={tokens} onGenerate={handleGenerate} />

          <details
            className="group overflow-hidden rounded-2xl border border-border/70 bg-card"
            data-testid="setup-guide-card"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-medium transition-colors hover:bg-muted/30 group-open:border-b group-open:border-border/60">
              <span className="flex items-center gap-2.5">
                <span className="flex size-7 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 shadow-sm shadow-primary/10">
                  <Plug className="size-3.5 text-primary" aria-hidden />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-foreground">
                    How to connect Claude Desktop
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Step-by-step guide with troubleshooting
                  </span>
                </span>
              </span>
              <ChevronDown
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <div className="px-5 py-5 sm:px-6 sm:py-6">
              <SetupGuide variant="page" baseUrl={baseUrl} />
            </div>
          </details>
        </>
      ) : (
        <>
          <EmptyState onGenerate={handleGenerate} />
          <div className="rounded-2xl border border-border/70 bg-card px-5 py-5 sm:px-6 sm:py-6">
            <SetupGuide
              variant="page"
              baseUrl={baseUrl}
              onGenerateToken={handleGenerate}
            />
          </div>
        </>
      )}

      <MintDialog
        open={mintOpen}
        onOpenChange={setMintOpen}
        hasExistingTokens={hasTokens}
      />
    </>
  );
}
