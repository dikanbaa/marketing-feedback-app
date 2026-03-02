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

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

const columnVariants = {
  hidden: { opacity: 0, x: 40, scale: 0.96 },
  visible: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.5,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
  },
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
    <div className="space-y-4">
      {/* Mobile: pill selector */}
      <MobileColumnNav
        releases={releases}
        activeIndex={mobileIndex}
        onSelect={setMobileIndex}
      />

      {/* Mobile: single column view */}
      <div className="md:hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={releases[mobileIndex].id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25, ease: [0.25, 0.4, 0.25, 1] }}
          >
            <ReleaseColumn
              release={releases[mobileIndex]}
              depthIndex={getReleaseFutureIndex(releases, releases[mobileIndex].id)}
              isAdmin={false}
            >
              {releases[mobileIndex].items.map((item) => (
                <RoadmapItemCard
                  key={item.id}
                  item={item}
                  isAdmin={false}
                />
              ))}
            </ReleaseColumn>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Desktop: horizontal scroll board */}
      <motion.div
        ref={scrollRef}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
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
        {releases.map((release) => {
          const depthIndex = getReleaseFutureIndex(releases, release.id);

          return (
            <motion.div
              key={release.id}
              variants={columnVariants}
              className="shrink-0 snap-start"
            >
              <ReleaseColumn
                release={release}
                depthIndex={depthIndex}
                isAdmin={false}
              >
                {release.items.map((item) => (
                  <RoadmapItemCard
                    key={item.id}
                    item={item}
                    isAdmin={false}
                  />
                ))}
              </ReleaseColumn>
            </motion.div>
          );
        })}

        {/* Right-side breathing room */}
        <div className="shrink-0 w-1" aria-hidden />
      </motion.div>
    </div>
  );
}