"use client";

import * as React from "react";

import { Mention, MentionContent, MentionInput, MentionItem } from "@/components/ui/mention";
import { cn } from "@/lib/utils";

type MentionUser = {
  id: string;
  display: string;
};

type MentionsTextareaProps = {
  name: string;
  mentionsName?: string;
  value?: string;
  placeholder?: string;
  className?: string;
  maxLength?: number;
  required?: boolean;
  disabled?: boolean;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  minHeight?: number;
  onChange?: (value: string, mentions: MentionUser[]) => void;
};

type MentionOption = {
  id: string;
  name: string;
};

/* ------------------------------------------------------------------ */
/* Module-level cache for the user list (persists across mounts)       */
/* ------------------------------------------------------------------ */
let cachedUsers: MentionOption[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const VALUE_SEPARATOR = "::";

function buildMentionValue(option: MentionOption) {
  return `${option.name}${VALUE_SEPARATOR}${option.id}`;
}

function parseMentionValue(value: string) {
  const parts = value.split(VALUE_SEPARATOR);
  if (parts.length === 1) {
    return { name: value, id: value };
  }
  const id = parts.pop() ?? "";
  return { name: parts.join(VALUE_SEPARATOR), id };
}

function mapMentionUsers(ids: string[], options: MentionOption[]) {
  return ids.map((id) => ({
    id,
    display: options.find((option) => option.id === id)?.name ?? id,
  }));
}

export function MentionsTextarea({
  name,
  mentionsName = "mentions",
  value,
  placeholder,
  className,
  maxLength,
  required,
  disabled,
  ariaInvalid,
  ariaDescribedBy,
  minHeight = 160,
  onChange,
}: MentionsTextareaProps) {
  const [inputValue, setInputValue] = React.useState(value ?? "");
  const [mentionIds, setMentionIds] = React.useState<string[]>([]);
  const [options, setOptions] = React.useState<MentionOption[]>([]);
  const [status, setStatus] = React.useState<"idle" | "loading" | "error">("idle");

  React.useEffect(() => {
    if (value !== undefined && value !== inputValue) {
      setInputValue(value);
    }
  }, [inputValue, value]);

  React.useEffect(() => {
    // Return cached users immediately if the cache is still fresh
    if (cachedUsers && Date.now() - cacheTimestamp < CACHE_TTL) {
      setOptions(cachedUsers);
      setStatus("idle");
      return;
    }

    let isActive = true;
    const controller = new AbortController();

    const loadUsers = async () => {
      setStatus("loading");
      try {
        const response = await fetch("/api/users/search", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          if (isActive) setStatus("error");
          return;
        }
        const data = (await response.json()) as {
          users?: Array<{ id: string; name: string | null }>;
        };
        if (!isActive) return;
        const nextOptions = Array.isArray(data.users)
          ? data.users
              .map((user) => {
                const name = user.name?.trim();
                if (!name) return null;
                return { id: user.id, name };
              })
              .filter((option): option is MentionOption => Boolean(option))
          : [];
        // Populate the module-level cache
        cachedUsers = nextOptions;
        cacheTimestamp = Date.now();
        setOptions(nextOptions);
        setStatus("idle");
      } catch {
        if (isActive) setStatus("error");
      }
    };

    loadUsers();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const handleInputValueChange = React.useCallback(
    (next: string) => {
      setInputValue(next);
      onChange?.(next, mapMentionUsers(mentionIds, options));
    },
    [mentionIds, onChange, options]
  );

  const handleValueChange = React.useCallback(
    (nextValues: string[]) => {
      const parsed = nextValues.map(parseMentionValue).filter((entry) => entry.id);
      const ids = parsed.map((entry) => entry.id);
      setMentionIds(ids);
      onChange?.(inputValue, mapMentionUsers(ids, options));
    },
    [inputValue, onChange, options]
  );

  return (
    <div className={cn("w-full", className)}>
      <Mention
        onValueChange={handleValueChange}
        inputValue={inputValue}
        onInputValueChange={handleInputValueChange}
        trigger="@"
        disabled={disabled}
        required={required}
        className="w-full"
      >
        <MentionInput asChild>
          <textarea
            name={name}
            value={inputValue}
            placeholder={placeholder}
            maxLength={maxLength}
            required={required}
            disabled={disabled}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            style={{ minHeight }}
            className="min-h-[60px] resize-none"
          />
        </MentionInput>
        <MentionContent
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          avoidCollisions
          fitViewport
        >
          {status === "loading" ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">Loading users...</div>
          ) : null}
          {status === "error" ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">Unable to load mentions.</div>
          ) : null}
          {options.length === 0 && status === "idle" ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">No users available.</div>
          ) : null}
          {options.map((user) => (
            <MentionItem
              key={user.id}
              value={buildMentionValue(user)}
              label={user.name}
            >
              <span className="text-sm">{user.name}</span>
            </MentionItem>
          ))}
        </MentionContent>
      </Mention>
      <input type="hidden" name={mentionsName} value={JSON.stringify(mentionIds)} />
    </div>
  );
}
