"use client";

import * as React from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/utils";

type TiltCardProps = Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  children: React.ReactNode;
  tilt?: number;
  scale?: number;
  hoverLift?: number;
};

export function TiltCard({
  children,
  className,
  style,
  tilt = 6,
  scale = 1.02,
  hoverLift = -2,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  ...props
}: TiltCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const effectiveTilt = prefersReducedMotion ? 0 : tilt;

  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [effectiveTilt, -effectiveTilt]), {
    stiffness: 200,
    damping: 20,
  });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-effectiveTilt, effectiveTilt]), {
    stiffness: 200,
    damping: 20,
  });

  const reset = React.useCallback(() => {
    x.set(0);
    y.set(0);
  }, [x, y]);

  const handlePointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion) return;
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      x.set(px);
      y.set(py);
      onPointerMove?.(event);
    },
    [onPointerMove, prefersReducedMotion, x, y]
  );

  const handlePointerLeave = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      reset();
      onPointerLeave?.(event);
    },
    [onPointerLeave, reset]
  );

  const handlePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      reset();
      onPointerDown?.(event);
    },
    [onPointerDown, reset]
  );

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      style={{ perspective: "1000px", ...style }}
      className={cn("relative", className)}
      {...props}
    >
      <motion.div
        style={prefersReducedMotion ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        whileHover={prefersReducedMotion ? undefined : { scale, y: hoverLift }}
        whileTap={prefersReducedMotion ? undefined : { scale: Math.max(0.98, scale - 0.02) }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className="relative will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
