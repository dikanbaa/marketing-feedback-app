"use client";

import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PlatformDescriptionProps = {
  description: string;
  className?: string;
};

export function PlatformDescription({
  description,
  className,
}: PlatformDescriptionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const descriptionId = useId();
  const descriptionRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (isExpanded) return;
    const element = descriptionRef.current;
    if (!element) return;

    const updateOverflow = () => {
      setCanExpand(element.scrollHeight > element.clientHeight + 1);
    };

    updateOverflow();

    if (typeof ResizeObserver === "undefined") return;
    const resizeObserver = new ResizeObserver(updateOverflow);
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, [description, isExpanded]);

  return (
    <div className={cn("space-y-1", className)}>
      <p
        id={descriptionId}
        ref={descriptionRef}
        className={cn(
          "text-muted-foreground",
          !isExpanded && "line-clamp-2"
        )}
      >
        {description}
      </p>
      {canExpand && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-xs"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-controls={descriptionId}
        >
          {isExpanded ? "View less" : "View more"}
        </Button>
      )}
    </div>
  );
}
