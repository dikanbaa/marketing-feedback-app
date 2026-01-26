"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { BarChart3, Layers, MessageSquareText, Settings } from "lucide-react";

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.15,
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

const adminSections = [
  {
    href: "/admin/platforms",
    title: "Platforms",
    description: "Create, edit and delete internal platforms.",
    icon: Layers,
    color: "from-chart-1/20 to-chart-1/5",
    iconColor: "text-chart-1",
  },
  {
    href: "/admin/feedback",
    title: "Feedback",
    description: "Review, update status, and merge duplicates.",
    icon: MessageSquareText,
    color: "from-chart-2/20 to-chart-2/5",
    iconColor: "text-chart-2",
  },
  {
    href: "/admin/stats",
    title: "Stats",
    description: "Platform utilization, engagement, and trends.",
    icon: BarChart3,
    color: "from-chart-3/20 to-chart-3/5",
    iconColor: "text-chart-3",
  },
];

export function AdminDashboard() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Settings className="h-5 w-5 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
        </div>
        <p className="text-muted-foreground">
          Manage platforms and moderate feedback submissions.
        </p>
      </motion.div>

      {/* Admin sections */}
      <motion.div
        variants={containerVariants}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {adminSections.map((section) => (
          <motion.div key={section.href} variants={itemVariants}>
            <Link href={section.href} className="group block">
              <div className="relative overflow-hidden rounded-xl border bg-card p-6 transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                {/* Background gradient */}
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${section.color} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
                />

                <div className="relative z-10 space-y-4">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-lg bg-secondary transition-colors group-hover:bg-background ${section.iconColor}`}
                  >
                    <section.icon className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold tracking-tight transition-colors group-hover:text-primary">
                      {section.title}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {section.description}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}
