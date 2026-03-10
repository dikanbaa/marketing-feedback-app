export const MAX_SCREENSHOTS = 5;
export const MAX_SCREENSHOT_SIZE = 5 * 1024 * 1024;
export const ALLOWED_SCREENSHOT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
] as const;

export type ScreenshotUpload = {
  filename: string;
  mimeType: string;
  data: Buffer<ArrayBuffer>;
  size: number;
};

export function parseMentionIds(rawValue: FormDataEntryValue | null) {
  if (typeof rawValue !== "string" || rawValue.trim().length === 0) return [];
  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((id) => String(id)).filter(Boolean)));
  } catch {
    return [];
  }
}

export async function processScreenshots(formData: FormData) {
  const files = formData.getAll("screenshots");
  const screenshots: ScreenshotUpload[] = [];

  for (const file of files.slice(0, MAX_SCREENSHOTS)) {
    if (!(file instanceof File) || file.size === 0) continue;
    if (!ALLOWED_SCREENSHOT_TYPES.includes(file.type as (typeof ALLOWED_SCREENSHOT_TYPES)[number])) {
      continue;
    }
    if (file.size > MAX_SCREENSHOT_SIZE) continue;

    const buffer = Buffer.from(await file.arrayBuffer()) as Buffer<ArrayBuffer>;
    screenshots.push({
      filename: file.name,
      mimeType: file.type,
      data: buffer,
      size: file.size,
    });
  }

  return screenshots;
}

// --- Attachment (text file) upload ---

export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
export const MAX_ATTACHMENT_TOTAL_SIZE = MAX_ATTACHMENTS * MAX_ATTACHMENT_SIZE;

const TEXT_MIME_PREFIXES = ["text/"] as const;

const TEXT_APPLICATION_TYPES = new Set([
  "application/json",
  "application/xml",
  "application/yaml",
  "application/x-yaml",
  "application/javascript",
  "application/typescript",
  "application/x-sh",
  "application/x-python",
  "application/sql",
  "application/graphql",
  "application/toml",
  "application/x-ndjson",
  "application/ld+json",
]);

const TEXT_FILE_EXTENSIONS = new Set([
  ".txt", ".log", ".csv", ".tsv", ".json", ".jsonl", ".ndjson",
  ".xml", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf",
  ".md", ".markdown", ".rst", ".adoc",
  ".html", ".htm", ".css", ".scss", ".less",
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".py", ".rb", ".java", ".kt", ".go", ".rs", ".c", ".cpp", ".h",
  ".cs", ".swift", ".php", ".lua", ".r", ".scala", ".sh", ".bash",
  ".sql", ".graphql", ".gql", ".prisma", ".proto",
  ".env", ".gitignore", ".dockerignore", ".editorconfig",
]);

export function isTextFile(mimeType: string, filename: string): boolean {
  if (TEXT_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix))) return true;
  if (TEXT_APPLICATION_TYPES.has(mimeType)) return true;
  const ext = filename.lastIndexOf(".") >= 0 ? filename.slice(filename.lastIndexOf(".")).toLowerCase() : "";
  return TEXT_FILE_EXTENSIONS.has(ext);
}

export type AttachmentUpload = {
  filename: string;
  mimeType: string;
  data: Buffer<ArrayBuffer>;
  size: number;
};

export async function processAttachments(formData: FormData) {
  const files = formData.getAll("attachments");
  const attachments: AttachmentUpload[] = [];

  for (const file of files.slice(0, MAX_ATTACHMENTS)) {
    if (!(file instanceof File) || file.size === 0) continue;
    if (!isTextFile(file.type, file.name)) continue;
    if (file.size > MAX_ATTACHMENT_SIZE) continue;

    const buffer = Buffer.from(await file.arrayBuffer()) as Buffer<ArrayBuffer>;
    attachments.push({
      filename: file.name,
      mimeType: file.type || "text/plain",
      data: buffer,
      size: file.size,
    });
  }

  return attachments;
}
