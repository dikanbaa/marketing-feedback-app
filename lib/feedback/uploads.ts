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
