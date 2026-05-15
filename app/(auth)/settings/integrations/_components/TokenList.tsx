import { EmptyState } from "./EmptyState";
import { TokenCard, type SerializedToken } from "./TokenCard";

export function TokenList({
  tokens,
  generateHref,
}: {
  tokens: SerializedToken[];
  generateHref: string;
}) {
  if (tokens.length === 0) {
    return <EmptyState generateHref={generateHref} />;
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
