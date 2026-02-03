"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Plus, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PlatformDescription } from "./platform-description";
import {
  PlatformTabs,
  type FeedbackItem,
  type FaqItem,
  type PlatformTabValue,
} from "./platform-tabs";

type PlatformViewProps = {
  platform: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    color: string | null;
  };
  feedbackItems: FeedbackItem[];
  canVote: boolean;
  faqs: FaqItem[];
  manageFaqsHref?: string;
  userGuideHref?: string;
};

export function PlatformView({
  platform,
  feedbackItems,
  canVote,
  faqs,
  manageFaqsHref,
  userGuideHref,
}: PlatformViewProps) {
  const [activeTab, setActiveTab] = React.useState<PlatformTabValue>("feedback");

  const submitConfig =
    activeTab === "success"
      ? {
          label: "Add Success Story",
          href: `/platforms/${platform.slug}/submit?type=success`,
          Icon: Trophy,
        }
      : {
          label: "Submit feedback",
          href: `/platforms/${platform.slug}/submit`,
          Icon: Plus,
        };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{platform.name}</h1>
            {platform.color && (
              <span
                className="h-3 w-3 rounded-full ring-2 ring-background"
                style={{ backgroundColor: platform.color }}
              />
            )}
          </div>
          <PlatformDescription
            description={platform.description ?? "Feedback and ideas"}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {userGuideHref ? (
            <Button asChild size="lg" variant="secondary" className="gap-2">
              <Link
                href={userGuideHref}
                prefetch={false}
                target="_blank"
                rel="noreferrer"
              >
                <BookOpen className="h-4 w-4" />
                User guide
              </Link>
            </Button>
          ) : null}
          <Button asChild size="lg" variant="elegant" className="group gap-2">
            <Link href={submitConfig.href}>
              <submitConfig.Icon className="h-4 w-4" />
              {submitConfig.label}
            </Link>
          </Button>
        </div>
      </div>

      <PlatformTabs
        feedbackItems={feedbackItems}
        canVote={canVote}
        faqs={faqs}
        platformSlug={platform.slug}
        manageFaqsHref={manageFaqsHref}
        value={activeTab}
        onValueChange={setActiveTab}
      />
    </div>
  );
}
