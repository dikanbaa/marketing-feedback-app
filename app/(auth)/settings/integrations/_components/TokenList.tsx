import { EmptyState } from "./EmptyState";
import { TokenCard, type SerializedToken } from "./TokenCard";

export function TokenList({
  tokens,
  onGenerate,
  generateHref,
}: {
  tokens: SerializedToken[];
  onGenerate?: () => void;
  generateHref?: string;
}) {
  if (tokens.length === 0) {
    if (onGenerate) {
      return <EmptyState onGenerate={onGenerate} />;
    }
    return <EmptyState generateHref={generateHref ?? "/settings/integrations"} />;
  }

  return (
    <ul
      data-slot="token-list"
      className="flex flex-col gap-3"
      aria-label="Personal access tokens"
    >
      {tokens.map((token) => (
        <li key={token.id}>
          <TokenCard token={token} />
        </li>
      ))}
    </ul>
  );
}
