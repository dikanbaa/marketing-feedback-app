import * as React from "react";
import { AlertTriangle, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function ErrorMessage({
  children,
  className,
  showIcon = false,
  Icon = AlertTriangle,
}: {
  children: React.ReactNode;
  className?: string;
  showIcon?: boolean;
  Icon?: LucideIcon;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive",
        showIcon && "flex items-start gap-3",
        className
      )}
    >
      {showIcon && (
        <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-destructive" />
      )}
      <div className={cn(showIcon && "pt-0.5")}>{children}</div>
    </div>
  );
}

