"use client";

import * as React from "react";
import { ExternalLink, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SubstrateLaunch } from "@/lib/substrate/types";

interface BuildWithSubstrateProps {
  feedbackId: string;
  repo: string;
  title: string;
  description: string;
}

export function BuildWithSubstrate({
  feedbackId,
  repo,
  title,
  description,
}: BuildWithSubstrateProps) {
  const [loading, setLoading] = React.useState(false);
  const [launches, setLaunches] = React.useState<SubstrateLaunch[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/substrate/launches/${feedbackId}`)
      .then((res) => res.json())
      .then((data) => setLaunches(data.launches ?? []))
      .catch(() => {});
  }, [feedbackId]);

  const handleLaunch = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/substrate/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedbackId, repo, title, description }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Launch failed (${res.status})`);
      }
      const { redirectUrl, launchId } = await res.json();

      window.open(redirectUrl, "_blank");

      setLaunches((prev) => [
        {
          id: launchId,
          feedbackId,
          redirectUrl,
          launchedBy: "You",
          launchedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to launch");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <Button
        variant="elegant"
        size="sm"
        onClick={handleLaunch}
        disabled={loading}
        className="gap-1.5"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ExternalLink className="h-3.5 w-3.5" />
        )}
        {loading ? "Launching..." : "Build with Substrate"}
      </Button>
      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}
      {launches.length > 0 && (
        <div className="flex flex-col gap-0.5">
          {launches.map((l) => (
            <a
              key={l.id}
              href={l.redirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {new Date(l.launchedAt).toLocaleDateString()} by {l.launchedBy}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
