"use client";

import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";

import { store } from "@/lib/store/store";

type Props = {
  children?: ReactNode;
};

export const NextAuthProvider = ({ children }: Props) => {
  return (
    <Provider store={store}>
      <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark">
        <SessionProvider>{children}</SessionProvider>
      </ThemeProvider>
    </Provider>
  );
};
