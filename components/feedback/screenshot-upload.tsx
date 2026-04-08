"use client";

import * as React from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import { ImagePlus, X, Upload } from "lucide-react";

const MAX_SCREENSHOT_FILES = 5;
const MAX_SCREENSHOT_FILE_SIZE = 5 * 1024 * 1024;
export const MAX_SCREENSHOT_TOTAL_SIZE = MAX_SCREENSHOT_FILES * MAX_SCREENSHOT_FILE_SIZE;
const MAX_SCREENSHOT_FILE_SIZE_MB = Math.round(MAX_SCREENSHOT_FILE_SIZE / (1024 * 1024));
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

type ScreenshotFile = {
  id: string;
  file: File;
  preview: string;
};

export function ScreenshotUpload({
  onChange,
}: {
  onChange: (files: File[]) => void;
}) {
  const [screenshots, setScreenshots] = React.useState<ScreenshotFile[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    return () => {
      screenshots.forEach((s) => URL.revokeObjectURL(s.preview));
    };
  }, [screenshots]);

  function processFiles(files: FileList | File[]) {
    setError(null);
    const incoming = Array.from(files);
    const valid: ScreenshotFile[] = [];

    for (const file of incoming) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setError("Only PNG, JPEG, GIF, and WebP images are allowed");
        continue;
      }
      if (file.size > MAX_SCREENSHOT_FILE_SIZE) {
        setError(`Images must be under ${MAX_SCREENSHOT_FILE_SIZE_MB}MB`);
        continue;
      }
      if (screenshots.length + valid.length >= MAX_SCREENSHOT_FILES) {
        setError(`Maximum ${MAX_SCREENSHOT_FILES} screenshots allowed`);
        break;
      }
      valid.push({
        id: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
      });
    }

    if (valid.length > 0) {
      const next = [...screenshots, ...valid];
      setScreenshots(next);
      onChange(next.map((s) => s.file));
    }
  }

  function removeScreenshot(id: string) {
    const target = screenshots.find((s) => s.id === id);
    if (target) URL.revokeObjectURL(target.preview);
    const next = screenshots.filter((s) => s.id !== id);
    setScreenshots(next);
    onChange(next.map((s) => s.file));
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
  }

  return (
    <div className="space-y-3">
      <label htmlFor="screenshot-upload-input" className="text-sm font-medium">Screenshots (optional)</label>

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Upload screenshots by clicking or dragging"
        className={`relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
          isDragging
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50 hover:bg-muted/30"
        }`}
      >
        <input
          ref={inputRef}
          id="screenshot-upload-input"
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          multiple
          onChange={(e) => e.target.files && processFiles(e.target.files)}
          className="hidden"
        />

        <motion.div
          animate={{ scale: isDragging ? 1.1 : 1 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="flex flex-col items-center gap-2"
        >
          {isDragging ? (
            <Upload className="h-8 w-8 text-primary" />
          ) : (
            <ImagePlus className="h-8 w-8 text-muted-foreground" />
          )}
          <div className="text-sm">
            <span className="font-medium text-primary">Click to upload</span>
            <span className="text-muted-foreground"> or drag and drop</span>
          </div>
          <p className="text-xs text-muted-foreground">
            PNG, JPEG, GIF, WebP up to {MAX_SCREENSHOT_FILE_SIZE_MB}MB
          </p>
        </motion.div>
      </div>

      <AnimatePresence mode="popLayout">
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            className="text-sm text-destructive"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence mode="popLayout">
        {screenshots.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5"
          >
            {screenshots.map((screenshot, index) => (
              <motion.div
                key={screenshot.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ delay: index * 0.05 }}
                className="group relative aspect-video overflow-hidden rounded-lg border bg-muted"
              >
                <Image
                  src={screenshot.preview}
                  alt="Uploaded screenshot"
                  fill
                  sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover"
                  unoptimized
                />
                <div className="absolute inset-0 bg-overlay/0 transition-colors group-hover:bg-overlay/40 [@media(hover:none)]:bg-overlay/30" />
                <button
                  type="button"
                  aria-label="Remove screenshot"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeScreenshot(screenshot.id);
                  }}
                  className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-overlay/60 text-primary-foreground opacity-0 backdrop-blur-sm transition-opacity hover:bg-overlay/80 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-90"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-0 left-0 right-0 truncate bg-gradient-to-t from-overlay/60 to-transparent p-2 pt-6 opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                  <p className="truncate text-xs text-primary-foreground">
                    {screenshot.file.name}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
