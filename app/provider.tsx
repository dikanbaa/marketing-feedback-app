"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";

type Props = {
  children?: ReactNode;
};

export const NextAuthProvider = ({ children }: Props) => {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark">
      <SessionProvider>{children}</SessionProvider>
    </ThemeProvider>
  );
};
