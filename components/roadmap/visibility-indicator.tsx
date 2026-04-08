"use client";

import { motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";

type VisibilityIndicatorProps = {
  isVisible: boolean;
  onToggle: () => void;
};

export function VisibilityIndicator({
  isVisible,
  onToggle,
}: VisibilityIndicatorProps) {
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      whileHover={{ scale: 1.15 }}
      whileTap={{ scale: 0.9 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      className={cn(
        "rounded p-0.5 transition-colors",
        isVisible
          ? "text-muted-foreground/50 hover:bg-foreground/5 hover:text-foreground"
          : "text-service-degraded/70 hover:bg-service-degraded/10 hover:text-service-degraded"
      )}
      aria-label={isVisible ? "Item is visible" : "Item is hidden"}
      title={isVisible ? "Hide from public roadmap" : "Show on public roadmap"}
    >
      {isVisible ? (
        <Eye className="h-3.5 w-3.5" />
      ) : (
        <EyeOff className="h-3.5 w-3.5" />
      )}
    </motion.button>
  );
}
