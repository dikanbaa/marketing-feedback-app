import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { NextAuthProvider } from "@/app/provider";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Feedback Center",
    template: "Feedback Center | %s",
  },
  description: "Internal feedback and ideas tracker",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <NextAuthProvider>
          <div className="bg-mesh-gradient relative min-h-screen text-foreground transition-colors duration-300">
            <SiteHeader />
            <main className="mx-auto w-full max-w-5xl px-6 py-10">
              {children}
            </main>
          </div>
          <Toaster />
        </NextAuthProvider>
      </body>
    </html>
  );
}
