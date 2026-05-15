# Pulse MCP

Pulse exposes its feedback platform to AI assistants over the [Model Context Protocol (MCP)](https://modelcontextprotocol.io). With Pulse MCP your AI assistant can search feedback, vote, comment, file new items, and watch threads, all under your Pulse account, all auditable, and all gated by scopes you choose.

This is the full reference. If you just want to get up and running, jump to [Quick Start](#quick-start).

## Table of Contents

1. [Overview](#overview)
2. [Quick Start](#quick-start)
3. [Supported Clients](#supported-clients)
4. [Scopes](#scopes)
5. [Tool Catalog](#tool-catalog)
6. [Resource Catalog](#resource-catalog)
7. [Security Model](#security-model)
8. [Rate Limits](#rate-limits)
9. [Troubleshooting](#troubleshooting)
10. [FAQ](#faq)

---

## Overview

**What is MCP?** A protocol that lets AI clients (Claude Desktop, Cursor, Claude Code, etc.) connect to your tools the way browsers connect to websites. Once connected, the AI can call tools and read resources you've authorized.

**What does Pulse expose?**

- 14 tools covering search, voting, commenting, creating feedback, watching, and (for admins) status changes.
- 3 resource templates for fetching individual feedback items, platforms, and your own activity as Markdown.
- All read-only by default. Writes need `feedback:write`. Admin-only tools need `feedback:admin` plus an Admin role on your Pulse account.

**Who can use it?** Any Pulse user. You mint tokens at `/settings/integrations`. You pick the scopes. You revoke any time.

---

## Quick Start

It takes about 90 seconds.

### 1. Mint a token

Go to **`/settings/integrations`** in Pulse, click **New token**, name it something specific ("Claude Desktop · personal laptop"), pick the scopes you want, and click **Create**.

You'll see the full token **once**. Copy it.

```
plse_live_<long-string-of-base62>
```

> Tokens are unrecoverable. If you lose one, revoke it and mint a new one.

### 2. Paste it into your client

Pulse shows you a copy-paste config for the client you're using. Drop it into the right config file (Claude Desktop's `claude_desktop_config.json`, Cursor's MCP settings, etc.) and restart the client.

### 3. Ask your assistant something

> "Show me the top 5 open feature requests across all platforms in Pulse."

The assistant calls `feedback_center_search_feedback`, gets a Markdown summary back, and answers in plain English.

That's it.

---

## Supported Clients

Pulse MCP works with any client that supports MCP over `streamable-http`. The three we test against:

### Claude Desktop

> [Screenshot: Claude Desktop settings → Developer → Edit Config opens claude_desktop_config.json]

1. Open Claude Desktop, go to **Settings → Developer → Edit Config**.
2. Add a new entry under `mcpServers`:

```json
{
  "mcpServers": {
    "pulse": {
      "url": "https://pulse.your-domain.com/api/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}
```

3. Save the file and **fully quit and reopen** Claude Desktop. The new server appears in the tools menu.

### Cursor

> [Screenshot: Cursor → Settings → Cursor Settings → MCP, with Pulse listed as Connected]

1. In Cursor, open **Settings → Cursor Settings → MCP**.
2. Click **Add new MCP server**, choose **HTTP**.
3. Paste:

```json
{
  "name": "pulse",
  "url": "https://pulse.your-domain.com/api/mcp",
  "headers": {
    "Authorization": "Bearer <YOUR_TOKEN>"
  }
}
```

4. Save. Cursor connects on the next chat turn.

### Claude Code

> [Screenshot: terminal showing claude mcp add succeeding and claude mcp list showing pulse connected]

```bash
claude mcp add pulse \
  --transport http \
  --url https://pulse.your-domain.com/api/mcp \
  --header "Authorization: Bearer <YOUR_TOKEN>"
```

To verify:

```bash
claude mcp list
```

You should see `pulse · connected`.

---

## Scopes

Scopes are explicit. There's no implication chain. If you want admin tools you also need `feedback:read` (or `:write`) for the matching read/write tools to work.

| Scope | What it unlocks |
|---|---|
| `feedback:read` | Read feedback, votes, comments, platforms, your activity, and the public roadmap. |
| `feedback:write` | Vote, comment, create feedback, watch items, and request reopens. |
| `feedback:admin` | **[Admin only]** Update feedback status and merge duplicates. Only effective if your Pulse account is an Admin. |

> Granting `feedback:admin` to a non-admin account is harmless. The token won't be able to call admin tools because Pulse re-checks your role on every request.

---

## Tool Catalog

All 14 tools, grouped by scope.

### Read tools (`feedback:read`)

| Tool | Description | Sample prompt |
|---|---|---|
| `feedback_center_search_feedback` | Search and filter feedback across all platforms. Returns title, status, type, vote score, platform. | "Show me top 5 open feature requests for Origination." |
| `feedback_center_get_feedback` | Full details for one feedback item, including comments, votes, and reopen history. | "Read feedback `cm123abc` and summarize the discussion." |
| `feedback_center_list_platforms` | List every platform with its slug, description, and stats. | "What platforms can I file feedback against?" |
| `feedback_center_get_my_activity` | Recent feedback you authored, voted on, or commented on. | "What did I do in Pulse this week?" |
| `feedback_center_get_roadmap` | Public roadmap for one platform, grouped by status column. | "What's planned for Origination next quarter?" |

### Write tools (`feedback:write`)

| Tool | Description | Sample prompt |
|---|---|---|
| `feedback_center_create_feedback` | File a new bug, feature request, improvement, or success story. Pulse warns about likely duplicates. | "File a bug in Origination: the export button is greyed out for read-only users." |
| `feedback_center_vote` | Upvote a feedback item. | "Upvote `cm123abc` for me." |
| `feedback_center_unvote` | Remove your upvote. | "Take my vote off `cm123abc`." |
| `feedback_center_comment` | Add a comment, optionally with @mentions. | "Comment on `cm123abc` saying I'm hitting this too on Safari." |
| `feedback_center_watch` | Watch a feedback item to get notified on updates. | "Watch `cm123abc` for me." |
| `feedback_center_unwatch` | Stop watching. | "Unwatch `cm123abc`." |
| `feedback_center_request_reopen` | Ask a Pulse admin to reopen a closed item, with a reason. | "Request reopen on `cm123abc` because the bug came back in 4.2.1." |

### Admin tools (`feedback:admin` + Admin role)

| Tool | Description | Sample prompt |
|---|---|---|
| `feedback_center_update_status` | Move a feedback item to a new status. Notifies author and watchers. | "Mark `cm123abc` as IN_PROGRESS with a note." |
| `feedback_center_merge_duplicates` | Merge feedback B into A. Migrates votes (deduped). NOT REVERSIBLE. | "Merge `cm999xyz` into `cm123abc`." |

---

## Resource Catalog

Resources are read-only Markdown views your client can fetch by URI. All resources require `feedback:read`.

| URI | Description |
|---|---|
| `pulse://feedback/{id}` | One feedback item rendered as Markdown, including comments. Equivalent to `feedback_center_get_feedback` but cacheable by the client. |
| `pulse://platforms/{slug}` | A platform's overview, FAQs, and status banner. |
| `pulse://me` | Your own profile, recent activity, and badges, all as Markdown. |

Example, from a client that supports resource references:

> "Compare `pulse://feedback/cm123abc` with `pulse://feedback/cm999xyz`."

---

## Security Model

**Token format**

```
plse_live_<base62 secret>_<base62 checksum>
```

The visible `plse_live_<16 chars>` prefix is the only part stored in plaintext, used for fast lookup. The secret half is hashed with SHA-256 and the hash alone is what Pulse stores. The hash + checksum + constant-time compare design matches Pulse's existing API key pattern.

**Expiry**

- Default: **30 days** from mint.
- Maximum: **90 days**. There's no "never expires" option.
- Tokens past their `expiresAt` fail authentication immediately.

**Revoke**

Revoke any token from `/settings/integrations`. Revocation takes effect on the next request. Already in-flight requests finish.

**Audit logging**

Every MCP call writes one row to `McpAuditLog` with: timestamp, user id, tool name, scope, outcome, latency, error code, and a **truncated** IP (`/24` for v4, first 3 hextets for v6). Tool inputs and outputs are **never** stored. User-Agent is truncated to 64 characters.

**No PII guarantee**

- Full IP and User-Agent never reach the database.
- Tool input and output payloads are never stored.
- Token values are never visible to the audit module; only opaque token ids.
- Admins can view the audit at `/admin/mcp-audit`.

---

## Rate Limits

Two layers, both per-minute, both checked before tool execution:

| Layer | Sustained | Burst |
|---|---|---|
| Per token | 60/min | 120/min |
| Per user (across all your tokens) | 200/min | 200/min |

When you hit a limit, Pulse returns an MCP error with `outcome: DENIED_RATE` and a `Retry-After` hint in seconds. Sensible client behavior is to back off for that long, then try again.

```
Error: rate_limited
You've hit 120 calls in the last minute on this token. Try again in 18s.
```

If you regularly hit the limit, mint a second token for a different workflow, or batch your requests.

---

## Troubleshooting

### "Token not working"

1. Check expiry. Tokens default to 30 days.
2. Check revocation at `/settings/integrations`.
3. Make sure you copied the full token, including both `plse_live_` and the trailing checksum.
4. Confirm the client is sending `Authorization: Bearer <token>`, not just `<token>`.

### "Scope errors"

If a tool returns `scope_denied`, the token wasn't minted with the right scope. Mint a new token with the scope you need. You can run multiple tokens at once.

### "Rate limit hit"

Wait the `Retry-After` and try again. If this happens often, look at what your client is doing in a loop. Sometimes the answer is "ask the assistant to be less chatty" rather than mint more tokens.

### "Tool not found"

Tool names are case-sensitive and live in the catalog above. If you typed `feedback_center_search_feedbacks` (extra `s`), it won't resolve. Check spelling against [Tool Catalog](#tool-catalog).

### "Connection refused / 401 on every call"

- Confirm the URL ends in `/api/mcp`, not `/api/mcp/` or `/mcp`.
- Confirm `Authorization: Bearer ` (with the trailing space) prefixes the token.
- Try `curl` against `/api/mcp` with the same header to isolate client vs server.

---

## FAQ

**Can I share a token with a teammate?**
No. One token per device per person. Sharing makes audit useless and breaks Pulse's per-user rate limit.

**Can I have multiple tokens?**
Yes. Most users have at least two: one for desktop, one for terminal. Mint as many as you need; revoke the ones you stop using.

**Does an admin token work for read-only tools too?**
No. Scopes are explicit. An admin-only token can call `feedback_center_update_status` but not `feedback_center_search_feedback`. Mint with `feedback:read,feedback:write,feedback:admin` for full access.

**Why no OAuth?**
OAuth flows are clunky inside MCP clients today. Personal access tokens with explicit scopes and short expiries give us the same security properties with a simpler UX. OAuth is on the roadmap for v2.

**What if I accidentally commit a token to a repo?**
Revoke it immediately at `/settings/integrations`. The token stops working on the next request. Mint a fresh one. Don't try to "edit it out of git history" without revoking first.

**Does Pulse log my prompts?**
No. Pulse only sees the tool calls your client makes after the assistant decides what to do. Pulse logs the call (tool name, outcome, latency), not the conversation that led to it.

**Can I use this from my own scripts?**
Yes. Anything that speaks MCP `streamable-http` works. There's no Pulse-specific SDK, by design.

**My token expired and I had work in flight, did anything get lost?**
No. In-flight requests on a now-expired token complete. Only new requests after expiry fail.

---

Built with [@modelcontextprotocol/sdk](https://www.npmjs.com/package/@modelcontextprotocol/sdk). Audit log lives at `/admin/mcp-audit` (admins only). Source: `lib/mcp/`, `app/api/mcp/`, `app/(auth)/settings/integrations`.
