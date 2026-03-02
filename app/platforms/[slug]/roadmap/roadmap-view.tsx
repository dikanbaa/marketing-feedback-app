"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Map, ChevronLeft, ChevronRight } from "lucide-react";

import type { RoadmapReleaseWithItems } from "@/lib/roadmap/types";
import { getReleaseFutureIndex } from "@/lib/roadmap/utils";
import { ReleaseColumn } from "@/components/roadmap/release-column";
import { RoadmapItemCard } from "@/components/roadmap/roadmap-item-card";
import { EmptyState } from "@/components/ui/empty-state";

/* ─── Animation variants ──────────────────────────────────── */

/**
 * Column entrance — scroll-triggered via whileInView.
 * Index-based delay gives a staggered cascade effect for initially
 * visible columns, capped at 0.4 s so late columns don't lag.
 */
const columnVariants = {
  hidden: { opacity: 0, x: 40, scale: 0.96 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.5,
      delay: Math.min(i * 0.12, 0.4),
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  }),
};

/**
 * Card cascade — each card slides up in sequence within its column.
 * A 150 ms base delay lets the column entrance get a head start,
 * then each card adds 60 ms of stagger for a "falling domino" feel.
 */
const cardVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.97 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 25,
      delay: 0.15 + i * 0.06,
    },
  }),
};

/** Mobile column swap — directional slide based on navigation direction */
const mobileSwapVariants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? 60 : -60,
    scale: 0.97,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir > 0 ? -60 : 60,
    scale: 0.97,
  }),
};

const mobileSwapTransition = {
  duration: 0.3,
  ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
};

/* ─── Mobile column selector ─────────────────────────────── */

function MobileColumnNav({
  releases,
  activeIndex,
  onSelect,
}: {
  releases: RoadmapReleaseWithItems[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 md:hidden">
      <button
        type="button"
        disabled={activeIndex === 0}
        onClick={() => onSelect(activeIndex - 1)}
        className="flex size-8 items-center justify-center rounded-lg border bg-card/80 text-muted-foreground transition-colors hover:bg-accent disabled:opacity-30 disabled:pointer-events-none"
      >
        <ChevronLeft className="size-4" />
      </button>

      <div className="flex items-center gap-1.5 overflow-x-auto">
        {releases.map((release, i) => (
          <button
            key={release.id}
            type="button"
            onClick={() => onSelect(i)}
            className={`
              shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all duration-200
              ${
                i === activeIndex
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
              }
            `}
          >
            {release.name}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={activeIndex === releases.length - 1}
        onClick={() => onSelect(activeIndex + 1)}
        className="flex size-8 items-center justify-center rounded-lg border bg-card/80 text-muted-foreground transition-colors hover:bg-accent disabled:opacity-30 disabled:pointer-events-none"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}

/* ─── Main View ───────────────────────────────────────────── */

interface RoadmapViewProps {
  releases: RoadmapReleaseWithItems[];
}

export function RoadmapView({ releases }: RoadmapViewProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [mobileIndex, setMobileIndex] = React.useState(0);
  const [mobileDir, setMobileDir] = React.useState(1);

  /* ── Mobile nav with direction tracking ── */
  const handleMobileSelect = React.useCallback(
    (index: number) => {
      setMobileDir(index > mobileIndex ? 1 : -1);
      setMobileIndex(index);
    },
    [mobileIndex]
  );

  /* ── Keyboard navigation ── */
  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!scrollRef.current) return;
      const container = scrollRef.current;
      const columnWidth = 340; // min-w-80 (320px) + gap

      if (e.key === "ArrowRight") {
        e.preventDefault();
        container.scrollBy({ left: columnWidth, behavior: "smooth" });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        container.scrollBy({ left: -columnWidth, behavior: "smooth" });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  /* ── Empty state ── */
  if (releases.length === 0) {
    return (
      <EmptyState
        icon={Map}
        title="Roadmap coming soon"
        description="The team is planning what's next. Check back soon to see upcoming features and improvements."
      />
    );
  }

  return (
    <div className="relative space-y-4">
      {/* ── Corridor atmosphere — ambient depth glow ── */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden md:block"
        aria-hidden
      >
        <div className="absolute -top-24 left-0 h-[400px] w-[600px] rounded-full bg-primary/[0.03] blur-[100px] dark:bg-primary/[0.08]" />
        <div className="absolute -bottom-20 right-1/4 h-[300px] w-[400px] rounded-full bg-chart-2/[0.02] blur-[80px] dark:bg-chart-2/[0.06]" />
      </div>

      {/* Mobile: pill selector */}
      <MobileColumnNav
        releases={releases}
        activeIndex={mobileIndex}
        onSelect={handleMobileSelect}
      />

      {/* Mobile: single column view with directional swap */}
      <div className="md:hidden">
        <AnimatePresence mode="wait" custom={mobileDir}>
          <motion.div
            key={releases[mobileIndex].id}
            custom={mobileDir}
            variants={mobileSwapVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={mobileSwapTransition}
          >
            <ReleaseColumn
              release={releases[mobileIndex]}
              depthIndex={getReleaseFutureIndex(
                releases,
                releases[mobileIndex].id
              )}
              isAdmin={false}
            >
              {releases[mobileIndex].items.map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: i * 0.05,
                    ease: [0.25, 0.4, 0.25, 1],
                  }}
                >
                  <RoadmapItemCard item={item} isAdmin={false} />
                </motion.div>
              ))}
            </ReleaseColumn>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Desktop: horizontal scroll corridor */}
      <div
        ref={scrollRef}
        className="hidden md:flex gap-5 overflow-x-auto pb-4 scroll-smooth snap-x snap-mandatory"
        style={{
          /* Subtle fade at scroll edges */
          maskImage:
            "linear-gradient(to right, transparent, black 2%, black 98%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 2%, black 98%, transparent)",
        }}
        tabIndex={0}
        role="region"
        aria-label="Roadmap releases"
      >
        {releases.map((release, index) => {
          const depthIndex = getReleaseFutureIndex(releases, release.id);

          return (
            <motion.div
              key={release.id}
              custom={index}
              variants={columnVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              className="shrink-0 snap-start"
            >
              <ReleaseColumn
                release={release}
                depthIndex={depthIndex}
                isAdmin={false}
              >
                {release.items.map((item, i) => (
                  <motion.div
                    key={item.id}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.5 }}
                  >
                    <RoadmapItemCard item={item} isAdmin={false} />
                  </motion.div>
                ))}
              </ReleaseColumn>
            </motion.div>
          );
        })}

        {/* Right-side breathing room */}
        <div className="shrink-0 w-1" aria-hidden />
      </div>
    </div>
  );
}
