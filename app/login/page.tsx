import { Suspense } from "react";

import LoginClient from "./login-client";

export const metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginClient />
    </Suspense>
  );
}

function LoginFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="relative">
          <div className="h-14 w-14 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
        </div>
        <div className="space-y-1">
          <p className="text-lg font-medium">Redirecting to login</p>
          <p className="text-sm text-muted-foreground">
            Please wait while we authenticate you...
          </p>
        </div>
      </div>
    </div>
  );
}
