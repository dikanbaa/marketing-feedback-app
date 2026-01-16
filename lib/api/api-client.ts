export class ApiError extends Error {
  status: number;
  statusText: string;
  bodyText: string;

  constructor(args: { status: number; statusText: string; bodyText: string }) {
    super(
      `HTTP ${args.status}: ${args.statusText}${
        args.bodyText ? ` - ${args.bodyText}` : ""
      }`
    );
    this.status = args.status;
    this.statusText = args.statusText;
    this.bodyText = args.bodyText;
  }
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiFetchOptions = Omit<RequestInit, "method" | "headers" | "body"> & {
  method?: HttpMethod;
  headers?: HeadersInit;
  token?: string;
  jsonBody?: unknown;
  contentType?: string | null;
  throwOnError?: boolean;
};

export const buildApiUrl = (path: string) => {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "";
  if (!base) return path;
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = path.startsWith("/") ? path.slice(1) : path;
  return `${normalizedBase}${normalizedPath}`;
};

export const buildAuthHeaders = async (args: {
  token?: string;
  headers?: HeadersInit;
  jsonBody?: unknown;
  contentType?: string | null;
}) => {
  const resolvedContentType =
    args.contentType !== undefined
      ? args.contentType
      : args.jsonBody !== undefined
        ? "application/json"
        : undefined;

  const baseHeaders: HeadersInit = resolvedContentType
    ? { "Content-Type": resolvedContentType, Authorization: `Bearer ${args.token}` }
    : { Authorization: `Bearer ${args.token}` };

  return { ...baseHeaders, ...(args.headers ?? {}) };
};

export const apiFetchResponse = async (
  path: string,
  options: ApiFetchOptions = {}
) => {
  const url = buildApiUrl(path);
  const headers = await buildAuthHeaders({
    token: options.token,
    headers: options.headers,
    jsonBody: options.jsonBody,
    contentType: options.contentType,
  });

  const response = await fetch(url, {
    ...options,
    method: options.method ?? "GET",
    headers,
    body: options.jsonBody !== undefined ? JSON.stringify(options.jsonBody) : undefined,
  });

  if (response.ok || options.throwOnError === false) return response;

  const bodyText = await response.text().catch(() => "");
  throw new ApiError({ status: response.status, statusText: response.statusText, bodyText });
};

export const apiFetchJson = async <T>(
  path: string,
  options: ApiFetchOptions = {}
) => {
  const response = await apiFetchResponse(path, options);
  return (await response.json()) as T;
};
