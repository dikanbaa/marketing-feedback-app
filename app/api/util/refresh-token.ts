type RefreshableToken = {
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
  error?: string;
  [key: string]: unknown;
};

type RefreshResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
};

export async function refreshAccessToken(token: RefreshableToken) {
  const authBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL;
  const clientId = process.env.NEXT_PUBLIC_CLIENT_ID;

  if (!authBaseUrl || !clientId || !token.refresh_token) {
    return { ...token, error: "RefreshAccessTokenError" };
  }

  const tokenUrl = new URL("/oauth2/v1/token", authBaseUrl);
  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: "refresh_token",
    refresh_token: token.refresh_token,
  });

  if (process.env.CLIENT_SECRET) {
    body.set("client_secret", process.env.CLIENT_SECRET);
  }

  try {
    const response = await fetch(tokenUrl.toString(), {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      method: "POST",
      body,
    });

    const refreshedTokens = (await response.json()) as RefreshResponse;

    if (!response.ok) {
      return { ...token, error: "RefreshAccessTokenError" };
    }

    return {
      ...token,
      access_token: refreshedTokens.access_token ?? token.access_token,
      refresh_token: refreshedTokens.refresh_token ?? token.refresh_token,
      expires_at: refreshedTokens.expires_in
        ? Math.floor(Date.now() / 1000 + refreshedTokens.expires_in)
        : token.expires_at,
      error: undefined,
    };
  } catch (error) {
    console.error("Token refresh failed:", error);
    return { ...token, error: "RefreshAccessTokenError" };
  }
}
