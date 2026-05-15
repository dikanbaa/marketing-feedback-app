import Link from "next/link";
import { Plus } from "lucide-react";

import { requireSession } from "@/lib/authz";
import * as tokenService from "@/lib/mcp/token-service";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

import { TokenList } from "./_components/TokenList";
import type { SerializedToken } from "./_components/TokenCard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Integrations · Pulse",
  description:
    "Connect Pulse to Claude Desktop, Cursor, or Claude Code with a Personal Access Token.",
};

const GENERATE_HREF = "/settings/integrations/new";

export default async function IntegrationsPage() {
  const session = await requireSession();
  const tokens = await tokenService.listTokens(session.user.id);

  const serialized: SerializedToken[] = tokens.map((t) => ({
    id: t.id,
    name: t.name,
    prefix: t.prefix,
    last4: t.last4,
    scopes: t.scopes,
    expiresAtIso: t.expiresAt.toISOString(),
    lastUsedAtIso: t.lastUsedAt ? t.lastUsedAt.toISOString() : null,
    createdAtIso: t.createdAt.toISOString(),
    revokedAtIso: t.revokedAt ? t.revokedAt.toISOString() : null,
  }));

  return (
    <section
      data-slot="integrations-page"
      className="space-y-8"
      aria-labelledby="integrations-heading"
    >
      <PageHeader
        size="lg"
        titleClassName="text-3xl font-semibold tracking-tight"
        title={<span id="integrations-heading">Integrations</span>}
        description="Connect Pulse to your AI assistant via Personal Access Tokens."
        actions={
          tokens.length > 0 ? (
            <Button asChild>
              <Link href={GENERATE_HREF}>
                <Plus className="size-4" aria-hidden />
                Generate Token
              </Link>
            </Button>
          ) : null
        }
      />

      <TokenList tokens={serialized} generateHref={GENERATE_HREF} />
    </section>
  );
}
