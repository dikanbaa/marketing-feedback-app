"use client";

import * as React from "react";

import { CharacterCountField } from "@/components/ui/character-count-field";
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
    <CharacterCountField label={label} count={length} max={maxLength}>
      <Textarea
        name={name}
        value={value}
        maxLength={maxLength}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
      />
    </CharacterCountField>
  );
}
