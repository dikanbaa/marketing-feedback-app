"use client";

import * as React from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

export type ConfigBadgeConfig = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  className: string;
  bgClassName: string;
};

export function ConfigBadge<T extends string>({
  value,
  config,
  showIcon = true,
  animate = true,
  iconClassName,
}: {
  value: T;
  config: Record<T, ConfigBadgeConfig>;
  showIcon?: boolean;
  animate?: boolean;
  iconClassName?: string | ((value: T) => string | undefined);
}) {
  const c = config[value];
  const Icon = c.icon;
  const resolvedIconClassName =
    typeof iconClassName === "function" ? iconClassName(value) : iconClassName;

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
        c.bgClassName,
        c.className
      )}
    >
      {showIcon && <Icon className={cn("h-3 w-3", resolvedIconClassName)} />}
      {c.label}
    </span>
  );

  if (!animate) return badge;

  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
    >
      {badge}
    </motion.span>
  );
}

