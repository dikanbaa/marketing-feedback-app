import { requireSession } from "@/lib/authz";
import * as tokenService from "@/lib/mcp/token-service";
import { PageHeader } from "@/components/ui/page-header";

import { IntegrationsClient } from "./_components/IntegrationsClient";
import type { SerializedToken } from "./_components/TokenCard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Integrations · Feedback Center",
  description:
    "Connect Feedback Center to Claude Desktop, Cursor, or Claude Code with a Personal Access Token.",
};

export default async function IntegrationsPage() {
  const session = await requireSession();
  const tokens = await tokenService.listTokens(session.user.id);
  const baseUrl = process.env.NEXTAUTH_URL ?? "";

  const serialized: SerializedToken[] = tokens.map((t) => ({
    id: t.id,
    name: t.name,
    prefix: t.prefix,
    last4: t.last4,
    scopes: t.scopes,
    expiresAtIso: t.expiresAt ? t.expiresAt.toISOString() : null,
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
        description="Connect Feedback Center to your AI assistant via Personal Access Tokens."
      />

      <IntegrationsClient tokens={serialized} baseUrl={baseUrl} />
    </section>
  );
}
