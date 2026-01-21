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

type GithubTokenCache = {
  value: string;
  expiresAt: number;
};

let cachedToken: GithubTokenCache | null = null;

function normalizePrivateKey(value: string) {
  return value.includes("\\n") ? value.replace(/\\n/g, "\n") : value;
}

export function isGithubConfigured() {
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (appId && installationId && privateKeyRaw) return true;
  return Boolean(process.env.GITHUB_TOKEN);
}

async function getInstallationToken() {
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (!appId || !installationId || !privateKeyRaw) return null;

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

async function getGithubToken() {
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID;
  const privateKeyRaw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (appId && installationId && privateKeyRaw) {
    try {
      return await getInstallationToken();
    } catch {
      return null;
    }
  }

  return process.env.GITHUB_TOKEN ?? null;
}

export async function createGithubIssue(
  input: CreateGithubIssueInput
): Promise<GithubIssueResult | null> {
  const token = await getGithubToken();
  if (!token) return null;
  try {
    const response = await fetch(
      `https://api.github.com/repos/${input.owner}/${input.repo}/issues`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "pulse",
        },
        body: JSON.stringify({
          title: input.title,
          body: input.body,
        }),
      }
    );

    if (!response.ok) return null;

    const data = (await response.json()) as { number: number; html_url: string };
    return { number: data.number, url: data.html_url };
  } catch {
    return null;
  }
}

export function buildGithubIssueBody(input: {
  platformName: string;
  feedbackId: string;
  description: string;
}) {
  return `Platform: ${input.platformName}\nFeedback ID: ${input.feedbackId}\n\n${input.description}`;
}
