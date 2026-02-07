"use client";

import { signOut, useSession } from "next-auth/react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

const buildOktaLogoutUrl = () => {
  const authBaseUrl = process.env.NEXT_PUBLIC_AUTH_URL;
  const clientId = process.env.NEXT_PUBLIC_CLIENT_ID;
  const redirectUrl = process.env.NEXT_PUBLIC_REDIRECT_URL;

  if (!authBaseUrl || !clientId || !redirectUrl) {
    return null;
  }

  const logoutUrl = new URL("/oauth2/v1/logout", authBaseUrl);
  logoutUrl.searchParams.set("client_id", clientId);
  logoutUrl.searchParams.set("post_logout_redirect_uri", redirectUrl);
  return logoutUrl.toString();
};

export default function LogoutClient() {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (status === "authenticated") {
      const oktaLogoutUrl = buildOktaLogoutUrl();
      void signOut({ redirect: false }).then(() => {
        window.location.href = oktaLogoutUrl ?? "/";
      });
    } else if (status === "unauthenticated") {
      router.replace("/");
    }
  }, [status, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p>Signing out...</p>
    </div>
  );
}
