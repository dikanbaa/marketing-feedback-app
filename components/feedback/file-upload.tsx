"use client";

import * as React from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import { Paperclip, FileText, X, Upload } from "lucide-react";
import {
  ALLOWED_SCREENSHOT_TYPES,
  MAX_SCREENSHOT_SIZE,
  MAX_ATTACHMENT_SIZE,
  isTextFile,
} from "@/lib/feedback/uploads";

export const MAX_UPLOAD_FILES = 10;

const MAX_SCREENSHOT_SIZE_MB = Math.round(MAX_SCREENSHOT_SIZE / (1024 * 1024));
const MAX_ATTACHMENT_SIZE_MB = Math.round(MAX_ATTACHMENT_SIZE / (1024 * 1024));

type UploadFile = {
  id: string;
  file: File;
  preview?: string;
  isImage: boolean;
};

export function isImageFile(file: File): boolean {
  return (ALLOWED_SCREENSHOT_TYPES as readonly string[]).includes(file.type);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileUpload({
  onChange,
}: {
  onChange: (files: File[]) => void;
}) {
  const [uploads, setUploads] = React.useState<UploadFile[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    return () => {
      uploads.forEach((u) => {
        if (u.preview) URL.revokeObjectURL(u.preview);
      });
    };
  }, [uploads]);

  function processFiles(files: FileList | File[]) {
    setError(null);
    const incoming = Array.from(files);
    const valid: UploadFile[] = [];

    for (const file of incoming) {
      const image = isImageFile(file);
      const text = !image && isTextFile(file.type, file.name);

      if (!image && !text) {
        setError("Only images and text-based files are allowed");
        continue;
      }
      if (image && file.size > MAX_SCREENSHOT_SIZE) {
        setError(`Images must be under ${MAX_SCREENSHOT_SIZE_MB}MB`);
        continue;
      }
      if (text && file.size > MAX_ATTACHMENT_SIZE) {
        setError(`Text files must be under ${MAX_ATTACHMENT_SIZE_MB}MB`);
        continue;
      }
      if (uploads.length + valid.length >= MAX_UPLOAD_FILES) {
        setError(`Maximum ${MAX_UPLOAD_FILES} files allowed`);
        break;
      }
      valid.push({
        id: crypto.randomUUID(),
        file,
        preview: image ? URL.createObjectURL(file) : undefined,
        isImage: image,
      });
    }

    if (valid.length > 0) {
      const next = [...uploads, ...valid];
      setUploads(next);
      onChange(next.map((u) => u.file));
    }
  }

  function removeFile(id: string) {
    const target = uploads.find((u) => u.id === id);
    if (target?.preview) URL.revokeObjectURL(target.preview);
    const next = uploads.filter((u) => u.id !== id);
    setUploads(next);
    onChange(next.map((u) => u.file));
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

  const images = uploads.filter((u) => u.isImage);
  const textFiles = uploads.filter((u) => !u.isImage);

  return (
    <div className="space-y-3">
      <label htmlFor="file-upload-input" className="text-sm font-medium">Attachments (optional)</label>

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
        aria-label="Upload files by clicking or dragging"
        className={`relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
          isDragging
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50 hover:bg-muted/30"
        }`}
      >
        <input
          ref={inputRef}
          id="file-upload-input"
          type="file"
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
            <Paperclip className="h-8 w-8 text-muted-foreground" />
          )}
          <div className="text-sm">
            <span className="font-medium text-primary">Click to upload</span>
            <span className="text-muted-foreground"> or drag and drop</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Images up to {MAX_SCREENSHOT_SIZE_MB}MB, text files up to{" "}
            {MAX_ATTACHMENT_SIZE_MB}MB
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
        {images.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5"
          >
            {images.map((img, index) => (
              <motion.div
                key={img.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ delay: index * 0.05 }}
                className="group relative aspect-video overflow-hidden rounded-lg border bg-muted"
              >
                <Image
                  src={img.preview!}
                  alt="Uploaded image"
                  fill
                  sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover"
                  unoptimized
                />
                <div className="absolute inset-0 bg-overlay/0 transition-colors group-hover:bg-overlay/40 [@media(hover:none)]:bg-overlay/30" />
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(img.id);
                  }}
                  className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-overlay/60 text-primary-foreground opacity-0 backdrop-blur-sm transition-opacity hover:bg-overlay/80 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-90"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-0 left-0 right-0 truncate bg-gradient-to-t from-overlay/60 to-transparent p-2 pt-6 opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                  <p className="truncate text-xs text-primary-foreground">
                    {img.file.name}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="popLayout">
        {textFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col gap-2"
          >
            {textFiles.map((attachment, index) => (
              <motion.div
                key={attachment.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ delay: index * 0.05 }}
                className="group flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2"
              >
                <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {attachment.file.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(attachment.file.size)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove file"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(attachment.id);
                  }}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
