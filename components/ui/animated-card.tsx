"use client";

import * as React from "react";
import { motion } from "motion/react";
import Link from "next/link";

import { cn } from "@/lib/utils";

interface AnimatedCardProps {
  children: React.ReactNode;
  className?: string;
  href?: string;
  index?: number;
}

export function AnimatedCard({
  children,
  className,
  href,
  index = 0,
}: AnimatedCardProps) {
  const cardClasses = cn(
    "group relative overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm",
    "transition-all duration-300 ease-out",
    "hover:shadow-lg hover:shadow-primary/5 hover:border-primary/20",
    "dark:hover:shadow-primary/10",
    className
  );

  const content = (
    <>
      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(600px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), hsl(var(--primary) / 0.03), transparent 40%)",
        }}
      />
      <div className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(105deg, transparent 40%, hsl(var(--primary) / 0.05) 45%, hsl(var(--primary) / 0.1) 50%, hsl(var(--primary) / 0.05) 55%, transparent 60%)",
            transform: "translateX(-100%)",
            animation: "shine 0.6s ease-out forwards",
          }}
        />
      </div>
      <div className="relative z-10">{children}</div>
    </>
  );

  const motionProps = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.4,
      delay: index * 0.1,
      ease: [0.25, 0.4, 0.25, 1] as [number, number, number, number],
    },
    whileHover: { y: -2, scale: 1.01 },
    whileTap: { scale: 0.99 },
  };

  if (href) {
    return (
      <motion.div {...motionProps}>
        <Link href={href} className={cardClasses}>
          {content}
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div {...motionProps} className={cardClasses}>
      {content}
    </motion.div>
  );
}
