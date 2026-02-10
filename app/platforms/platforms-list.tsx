"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";

import type { Platform } from "@prisma/client";

import { ServiceStatusBadge } from "@/components/platforms/service-status";

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 260,
      damping: 20,
    },
  },
};

export function PlatformsList({ platforms }: { platforms: Platform[] }) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="grid gap-4 sm:grid-cols-2"
    >
      {platforms.map((platform) => (
        <motion.div key={platform.id} variants={itemVariants} className="h-full">
          <Link href={`/platforms/${platform.slug}`} className="group block h-full">
            <div className="relative h-full overflow-hidden rounded-xl border bg-card p-6 transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
              {/* Gradient overlay on hover */}
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              
              {/* Platform color indicator */}
              {platform.color && (
                <motion.div
                  className="absolute right-0 top-0 h-24 w-24 -translate-y-12 translate-x-12 rounded-full opacity-20 blur-2xl transition-opacity duration-300 group-hover:opacity-30"
                  style={{ backgroundColor: platform.color }}
                />
              )}

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-lg font-semibold tracking-tight transition-colors group-hover:text-primary">
                      {platform.name}
                    </h2>
                    {platform.color && (
                      <span
                        className="h-2.5 w-2.5 rounded-full ring-2 ring-background"
                        style={{ backgroundColor: platform.color }}
                      />
                    )}
                    {platform.serviceStatus === "OPERATIONAL" ? null : (
                      <ServiceStatusBadge status={platform.serviceStatus} />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {platform.description ?? "No description"}
                  </p>
                </div>
                
                <motion.div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </motion.div>
              </div>
            </div>
          </Link>
        </motion.div>
      ))}
    </motion.div>
  );
}
