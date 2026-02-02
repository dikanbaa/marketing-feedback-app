"use client";

import * as React from "react";

import { Textarea } from "@/components/ui/textarea";

const DEFAULT_MAX_LENGTH = 2000;

type PlatformDescriptionFieldProps = {
  name?: string;
  defaultValue?: string | null;
  maxLength?: number;
  placeholder?: string;
  label?: string;
};

export function PlatformDescriptionField({
  name = "description",
  defaultValue = "",
  maxLength = DEFAULT_MAX_LENGTH,
  placeholder,
  label = "Description",
}: PlatformDescriptionFieldProps) {
  const [value, setValue] = React.useState(defaultValue ?? "");
  const length = value.length;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <label className="text-sm font-medium">{label}</label>
        <span className="text-xs text-muted-foreground">
          {length}/{maxLength}
        </span>
      </div>
      <Textarea
        name={name}
        value={value}
        maxLength={maxLength}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
