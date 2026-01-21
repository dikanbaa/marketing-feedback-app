import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: "USER" | "ADMIN";
  }

  interface Session {
    user: {
      id: string;
      role: "USER" | "ADMIN";
    } & DefaultSession["user"];
    access_token?: string;
    error?: string;
  }
}

declare module "@auth/core/adapters" {
  interface AdapterUser {
    role: "USER" | "ADMIN";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: "USER" | "ADMIN";
    name?: string | null;
    access_token?: string;
    refresh_token?: string;
    expires_at?: number;
    error?: string;
  }
}

