"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useSession } from "next-auth/react";
import darkLogo from "@/public/mdy_logo_rgb_white.png";
import lightLogo from "@/public/mdy_logo_rgb_black.png";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAppDispatch } from "@/lib/store/hooks";
import { loadUnreadCount } from "@/lib/store/slices/notifications-slice";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationsDropdown } from "@/components/notifications/notifications-dropdown";
import { BadgesPopover } from "@/components/badges/badges-popover";

const navItems = [
  { href: "/platforms", label: "Platforms" },
  { href: "/leaderboard", label: "Leaderboard" },
];

const userNavItem = { href: "/feedback", label: "My Feedback" };
const adminNavItem = { href: "/admin", label: "Admin" };

export function SiteHeader() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  React.useEffect(() => {
    dispatch(loadUnreadCount(session?.user?.id ?? null));
  }, [dispatch, session?.user?.id, pathname]);

  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.25, 0.4, 0.25, 1] }}
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-300",
        scrolled
          ? "border-b border-border/60 bg-background/80 shadow-sm backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="group flex items-center gap-3"
            aria-label="Pulse home"
          >
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <Image
                className="h-auto w-[140px] transition-opacity duration-200 group-hover:opacity-80 sm:w-[160px] dark:hidden"
                src={lightLogo}
                alt="Moody's logo"
                width={200}
                height={40}
                priority
              />
              <Image
                className="hidden h-auto w-[140px] transition-opacity duration-200 group-hover:opacity-80 sm:w-[160px] dark:block"
                src={darkLogo}
                alt="Moody's logo"
                width={200}
                height={40}
                priority
              />
            </motion.div>
            <span className="sr-only">Pulse</span>
          </Link>

          <nav className="flex items-center gap-1 text-sm">
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                isActive={pathname.startsWith(item.href)}
              >
                {item.label}
              </NavLink>
            ))}
            {session?.user ? (
              <NavLink href={userNavItem.href} isActive={pathname === userNavItem.href}>
                {userNavItem.label}
              </NavLink>
            ) : null}
            {isAdmin && (
              <NavLink
                href={adminNavItem.href}
                isActive={pathname.startsWith(adminNavItem.href)}
              >
                {adminNavItem.label}
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          {session?.user ? (
            <>
              <BadgesPopover />
              <NotificationsDropdown />
              <span className="hidden text-sm text-muted-foreground sm:inline">
                {session.user.name ?? session.user.email}
              </span>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button asChild variant="secondary" size="sm">
                  <Link href="/logout">Sign out</Link>
                </Button>
              </motion.div>
            </>
          ) : (
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button asChild variant="secondary" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
            </motion.div>
          )}
        </div>
      </div>
    </motion.header>
  );
}

function NavLink({
  href,
  isActive,
  children,
}: {
  href: string;
  isActive: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "relative px-3 py-2 text-sm font-medium transition-colors duration-200",
        isActive
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
      {isActive && (
        <motion.div
          layoutId="activeNav"
          className="absolute inset-x-1 -bottom-[1px] h-0.5 rounded-full bg-primary"
          transition={{ type: "spring", stiffness: 350, damping: 30 }}
        />
      )}
    </Link>
  );
}
