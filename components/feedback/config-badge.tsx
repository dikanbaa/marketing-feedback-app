"use client";

import * as React from "react";
import { motion } from "motion/react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ConfigBadgeConfig = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  className: string;
  bgClassName: string;
  iconClassName?: string;
};

export function ConfigBadge<T extends string>({
  value,
  config,
  showIcon = true,
  animate = true,
  iconClassName,
  className,
}: {
  value: T;
  config: Record<T, ConfigBadgeConfig>;
  showIcon?: boolean;
  animate?: boolean;
  iconClassName?: string | ((value: T) => string | undefined);
  className?: string;
}) {
  const c = config[value];
  const Icon = c.icon;
  const resolvedIconClassName =
    typeof iconClassName === "function" ? iconClassName(value) : iconClassName;

  const badge = (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 px-2.5 py-0.5 text-xs",
        c.bgClassName,
        c.className,
        className
      )}
    >
      {showIcon && (
        <Icon
          className={cn("h-3 w-3", c.iconClassName, resolvedIconClassName)}
        />
      )}
      {c.label}
    </Badge>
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

