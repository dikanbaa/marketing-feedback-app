import { Octokit } from "@octokit/rest";

type CreateGithubIssueInput = {
  owner: string;
  repo: string;
  title: string;
  body: string;
};

type GithubIssueResult = {
  number: number;
  url: string;
};

export type GithubReleaseNote = {
  id: number;
  name: string | null;
  tagName: string;
  htmlUrl: string;
  body: string;
  publishedAt: string | null;
  prerelease: boolean;
};

export type GithubReleaseFetchResult = {
  releases: GithubReleaseNote[];
  error?: string;
  status?: number;
  cached?: boolean;
};

type GithubAuthSource = "app" | "pat" | "none";

type GithubAuthContext = {
  token: string | null;
  source: GithubAuthSource;
  appId?: string | null;
  installationId?: string | null;
};

type GithubTokenCache = {
  value: string;
  expiresAt: number;
};

let cachedToken: GithubTokenCache | null = null;
const releasesCache = new Map<
  string,
  { fetchedAt: number; releases: GithubReleaseNote[] }
>();

function isValidEnvValue(value: string | undefined | null): value is string {
  if (!value) return false;
  const normalized = value.trim();
  return normalized.length > 0 && normalized !== "replace-me";
}

function normalizePrivateKey(value: string) {
  return value.includes("\\n") ? value.replace(/\\n/g, "\n") : value;
}

function formatAuthForLog(auth: GithubAuthContext) {
  if (auth.source === "app") {
    return `app installation=${auth.installationId ?? "unknown"}`;
  }
  if (auth.source === "pat") return "pat";
  return "none";
}

export function isGithubConfigured() {
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (
    isValidEnvValue(appId) &&
    isValidEnvValue(installationId) &&
    isValidEnvValue(privateKeyRaw)
  ) {
    return true;
  }
  return isValidEnvValue(process.env.GITHUB_TOKEN);
}

async function getInstallationToken() {
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (
    !isValidEnvValue(appId) ||
    !isValidEnvValue(installationId) ||
    !isValidEnvValue(privateKeyRaw)
  ) {
    return null;
  }

  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.value;
  }

  const privateKey = normalizePrivateKey(privateKeyRaw);
  const jwt = (await import("jsonwebtoken")).default;
  const appToken = jwt.sign({}, privateKey, {
    algorithm: "RS256",
    issuer: appId,
    expiresIn: 9 * 60,
  });

  const response = await fetch(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${appToken}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "pulse",
      },
    }
  );

  if (!response.ok) return null;

  const data = (await response.json()) as {
    token: string;
    expires_at: string;
  };

  const expiresAt = Date.parse(data.expires_at);
  cachedToken = {
    value: data.token,
    expiresAt: Number.isNaN(expiresAt) ? Date.now() + 60_000 : expiresAt,
  };
  return cachedToken.value;
}

async function getGithubAuth(): Promise<GithubAuthContext> {
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (
    isValidEnvValue(appId) &&
    isValidEnvValue(installationId) &&
    isValidEnvValue(privateKeyRaw)
  ) {
    try {
      const token = await getInstallationToken();
      if (token) {
        return {
          token,
          source: "app",
          appId,
          installationId,
        };
      }
      console.warn(
        `[github-auth] app token unavailable for installation ${installationId}`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.warn(
        `[github-auth] app token error for installation ${installationId}`,
        message
      );
    }
  }

  const token = process.env.GITHUB_TOKEN ?? null;
  if (isValidEnvValue(token)) {
    return { token, source: "pat" };
  }
  return { token: null, source: "none" };
}

function createOctokit(auth: GithubAuthContext) {
  return new Octokit({
    auth: auth.token ?? undefined,
    userAgent: "pulse",
  });
}

export async function createGithubIssue(
  input: CreateGithubIssueInput
): Promise<GithubIssueResult | null> {
  const auth = await getGithubAuth();
  if (!auth.token) {
    console.warn(
      `[github-issues] ${input.owner}/${input.repo} -> missing auth token`
    );
    return null;
  }
  console.info(
    `[github-issues] create ${input.owner}/${input.repo} auth=${formatAuthForLog(auth)}`
  );
  const octokit = createOctokit(auth);
  try {
    const response = await octokit.rest.issues.create({
      owner: input.owner,
      repo: input.repo,
      title: input.title,
      body: input.body,
    });
    return { number: response.data.number, url: response.data.html_url };
  } catch (error) {
    const status =
      typeof (error as { status?: number }).status === "number"
        ? (error as { status?: number }).status
        : undefined;
    const message =
      (error as { message?: string }).message ?? "GitHub API error";
    console.warn(
      `[github-issues] ${input.owner}/${input.repo} -> ${message}${
        status ? ` (${status})` : ""
      }`
    );
    return null;
  }
}

export async function fetchGithubReleases(input: {
  owner: string;
  repo: string;
  perPage?: number;
  revalidateSeconds?: number;
}): Promise<GithubReleaseFetchResult> {
  const auth = await getGithubAuth();
  const authLabel = formatAuthForLog(auth);
  const perPage = input.perPage ?? 5;
  const revalidateSeconds = input.revalidateSeconds ?? 900;
  const cacheKey = `${input.owner}/${input.repo}:${perPage}:${auth.source}`;
  const now = Date.now();

  if (revalidateSeconds > 0 && auth.source !== "none") {
    const cached = releasesCache.get(cacheKey);
    if (cached && now - cached.fetchedAt < revalidateSeconds * 1000) {
      console.info(
        `[release-notes] cache hit ${input.owner}/${input.repo} auth=${authLabel}`
      );
      return { releases: cached.releases, cached: true };
    }
  }

  if (!auth.token) {
    console.warn(
      `[release-notes] ${input.owner}/${input.repo} -> missing auth token`
    );
  }
  console.info(
    `[release-notes] GET /repos/${input.owner}/${input.repo}/releases perPage=${perPage} auth=${authLabel}`
  );
  const octokit = createOctokit(auth);
  try {
    const response = await octokit.rest.repos.listReleases({
      owner: input.owner,
      repo: input.repo,
      per_page: perPage,
    });
    const releases = response.data
      .filter((release) => !release.draft)
      .map((release) => ({
        id: release.id,
        name: release.name,
        tagName: release.tag_name,
        htmlUrl: release.html_url,
        body: release.body ?? "",
        publishedAt: release.published_at,
        prerelease: release.prerelease,
      }));
    releasesCache.set(cacheKey, { fetchedAt: now, releases });
    return { releases };
  } catch (error) {
    const status =
      typeof (error as { status?: number }).status === "number"
        ? (error as { status?: number }).status
        : undefined;
    const message =
      (error as { message?: string }).message ?? "GitHub API error";
    const errorMessage = status ? `${message} (${status})` : message;
    console.warn(
      `[release-notes] ${input.owner}/${input.repo} -> ${errorMessage}`
    );
    return { releases: [], error: errorMessage, status };
  }
}

export function buildGithubIssueBody(input: {
  platformName: string;
  feedbackId: string;
  description: string;
}) {
  return `Platform: ${input.platformName}\nFeedback ID: ${input.feedbackId}\n\n${input.description}`;
}
