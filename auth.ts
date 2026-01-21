import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { refreshAccessToken } from "@/app/api/util/refresh-token";
import { prisma } from "@/lib/db";

const oktaClientId =
  process.env.NEXT_PUBLIC_CLIENT_ID ?? "MISSING_OKTA_CLIENT_ID";
const oktaClientSecret =
  process.env.CLIENT_SECRET ?? "MISSING_OKTA_CLIENT_SECRET";
const oktaWellKnown = process.env.WELL_KNOWN_URL;
const oktaIssuer = oktaWellKnown
  ? oktaWellKnown.replace(/\/\.well-known\/openid-configuration\/?$/, "")
  : undefined;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers: [
    {
      id: "okta",
      name: "Okta",
      type: "oidc",
      clientId: oktaClientId,
      clientSecret: oktaClientSecret,
      issuer: oktaIssuer,
      authorization: { params: { scope: "openid profile email offline_access" } },
      idToken: true,
      checks: ["pkce", "state"],
      profile(profile) {
        // Prefer first + last name from OIDC claims, fall back to name or username
        const firstName = profile.given_name as string | undefined;
        const lastName = profile.family_name as string | undefined;
        const fullName =
          firstName && lastName
            ? `${firstName} ${lastName}`
            : (profile.name as string | undefined) || profile.preferred_username;

        return {
          id: profile.sub,
          name: fullName,
          email: profile.email,
          role: "USER",
        };
      },
    },
  ],
  callbacks: {
    async jwt({ token, account, user }) {
      if (account) {
        token.access_token = account.access_token;
        token.refresh_token = account.refresh_token;
        token.expires_at = account.expires_at;
      }

      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.name = user.name;
      }

      if (!token.id && token.sub) {
        token.id = token.sub;
      }

      if (typeof token.expires_at !== "number") {
        return token;
      }

      const shouldRefresh =
        Date.now() >= token.expires_at * 1000 - 60_000;

      if (!shouldRefresh) {
        return token;
      }

      return await refreshAccessToken(token);
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id ?? token.sub) as string;
        session.user.role = token.role as "USER" | "ADMIN";
        session.user.name = token.name as string | null | undefined;
      }
      session.access_token = token.access_token as string | undefined;
      if (token.error) {
        session.error = token.error as string;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    signOut: "/logout",
  },
});

