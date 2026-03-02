"use client";

import * as React from "react";
import { CalendarDays, Map, Plus, Route, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/* -------------------------------------------------------------------------- */
/*  Props                                                                      */
/* -------------------------------------------------------------------------- */

interface RoadmapEmptyStateProps {
  /** Whether the viewer has admin privileges */
  isAdmin?: boolean;
  /** Callback when the admin clicks "Create your first release" */
  onCreateRelease?: () => void;
  className?: string;
}

/* -------------------------------------------------------------------------- */
/*  Floating icon — decorative Lucide icon with drift animation               */
/* -------------------------------------------------------------------------- */

function FloatingIcon({
  icon: Icon,
  className,
  style,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cn(
        "absolute flex items-center justify-center rounded-xl border border-border/40 bg-card/80 shadow-sm backdrop-blur-sm",
        className
      )}
      style={style}
    >
      <Icon className="h-5 w-5 text-muted-foreground/60" />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Roadmap Empty State                                                        */
/* -------------------------------------------------------------------------- */

export function RoadmapEmptyState({
  isAdmin = false,
  onCreateRelease,
  className,
}: RoadmapEmptyStateProps) {
  return (
    <div
      className={cn(
        "relative flex min-h-[420px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-border/50 px-8 py-16",
        className
      )}
    >
      {/* Animated gradient background — uses gradient-shift keyframe */}
      <div
        className="animate-gradient pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage: [
            "radial-gradient(ellipse at 25% 30%, oklch(from var(--primary) l c h / 0.07) 0%, transparent 55%)",
            "radial-gradient(ellipse at 75% 60%, oklch(from var(--chart-2) l c h / 0.06) 0%, transparent 50%)",
            "radial-gradient(ellipse at 50% 90%, oklch(from var(--chart-5) l c h / 0.04) 0%, transparent 45%)",
          ].join(", "),
          backgroundSize: "200% 200%",
        }}
      />

      {/* Subtle grid overlay */}
      <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-40" />

      {/* Floating decorative icons */}
      <FloatingIcon
        icon={CalendarDays}
        className="animate-float left-[12%] top-[18%] h-11 w-11"
        style={{ animationDelay: "0s", animationDuration: "7s" }}
      />
      <FloatingIcon
        icon={Route}
        className="animate-float right-[14%] top-[22%] h-10 w-10"
        style={{ animationDelay: "1.5s", animationDuration: "8s" }}
      />
      <FloatingIcon
        icon={Sparkles}
        className="animate-float bottom-[20%] left-[18%] h-9 w-9"
        style={{ animationDelay: "0.8s", animationDuration: "6.5s" }}
      />
      <FloatingIcon
        icon={Map}
        className="animate-float bottom-[24%] right-[16%] h-10 w-10"
        style={{ animationDelay: "2.2s", animationDuration: "7.5s" }}
      />

      {/* Center content */}
      <div className="relative z-10 flex flex-col items-center gap-6 text-center">
        {/* Icon cluster */}
        <div className="relative flex items-center justify-center">
          <div className="animate-pulse-glow absolute h-20 w-20 rounded-full bg-primary/10" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/5 shadow-lg shadow-primary/5">
            <Map className="h-7 w-7 text-primary" />
          </div>
        </div>

        {/* Text */}
        <div className="space-y-2">
          <h3 className="text-xl font-semibold tracking-tight text-foreground">
            Roadmap coming soon
          </h3>
          <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">
            We&apos;re planning exciting things. Check back soon!
          </p>
        </div>

        {/* Admin CTA */}
        {isAdmin && onCreateRelease ? (
          <Button
            variant="elegant"
            size="default"
            className="mt-2 gap-2"
            onClick={onCreateRelease}
          >
            <Plus className="h-4 w-4" />
            Create your first release
          </Button>
        ) : null}
      </div>
    </div>
  );
}
