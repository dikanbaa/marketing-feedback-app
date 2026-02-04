"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

type MentionTextProps = {
  text: string;
  mentionClassName?: string;
};

const mentionPattern =
  /@([A-Za-z0-9][A-Za-z0-9._-]*\s+[A-Za-z0-9][A-Za-z0-9._-]*)(?=$|[^A-Za-z0-9._-])/g;

function isMentionBoundary(source: string, index: number) {
  if (index === 0) return true;
  const prev = source[index - 1];
  return !/[A-Za-z0-9@._-]/.test(prev);
}

export function MentionText({ text, mentionClassName }: MentionTextProps) {
  if (!text) return null;

  const parts: Array<string | React.ReactElement> = [];
  let lastIndex = 0;
  let matchIndex = 0;

  for (const match of text.matchAll(mentionPattern)) {
    const start = match.index ?? 0;
    if (!isMentionBoundary(text, start)) {
      continue;
    }
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }
    const mentionText = match[0];
    parts.push(
      <span
        key={`${start}-${matchIndex}`}
        className={cn(
          "inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[0.75rem] font-medium text-primary",
          mentionClassName
        )}
      >
        {mentionText}
      </span>
    );
    lastIndex = start + mentionText.length;
    matchIndex += 1;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <>{parts}</>;
}
