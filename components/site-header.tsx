"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { useSession } from "next-auth/react";
import { BarChart3, ChevronDown, KeyRound, Layers, LogOut, Map, Menu, RotateCcw, ShieldCheck } from "lucide-react";
import darkLogo from "@/public/mdy_logo_rgb_white.png";
import lightLogo from "@/public/mdy_logo_rgb_black.png";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { isMcpNew } from "@/lib/mcp/launch";
import { useAppDispatch } from "@/lib/store/hooks";
import { loadUnreadCount } from "@/lib/store/slices/notifications-slice";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationsDropdown } from "@/components/notifications/notifications-dropdown";
import { BadgesPopover } from "@/components/badges/badges-popover";
import { useMobileMenu } from "@/components/mobile-menu";

const navItems = [
  { href: "/platforms", label: "Platforms" },
  { href: "/leaderboard", label: "Leaderboard" },
];

const userNavItem = { href: "/feedback", label: "My Feedback" };
const adminMenuItems = [
  { href: "/admin/platforms", label: "Platforms", icon: Layers },
  { href: "/admin/stats", label: "Engagement", icon: BarChart3 },
  { href: "/admin/roadmap", label: "Roadmap", icon: Map },
  { href: "/admin/reopen-requests", label: "Reopen Requests", icon: RotateCcw },
  { href: "/admin/mcp-audit", label: "MCP Audit", icon: ShieldCheck },
];

export function SiteHeader() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { isOpen: mobileMenuOpen, toggle: toggleMobileMenu } = useMobileMenu();
  const [scrolled, setScrolled] = React.useState(false);
  const [optimisticHref, setOptimisticHref] = React.useState<string | null>(null);

  // Reset optimistic state once navigation completes
  React.useEffect(() => {
    setOptimisticHref(null);
  }, [pathname]);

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
  const activePath = optimisticHref ?? pathname;
  const isAdminActive = activePath.startsWith("/admin");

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
        <div className="flex items-center gap-4 md:gap-8">
          {/* Hamburger – mobile only */}
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground md:hidden"
            onClick={toggleMobileMenu}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link
            href="/"
            className="group flex shrink-0 items-center gap-3"
            aria-label="Feedback Center home"
          >
            <motion.div
              className="relative flex w-[140px] items-center"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <Image
                className="h-auto w-full transition-opacity duration-200 group-hover:opacity-80 dark:hidden"
                src={lightLogo}
                alt="Moody's logo"
                width={200}
                height={40}
                priority
              />
              <Image
                className="hidden h-auto w-full transition-opacity duration-200 group-hover:opacity-80 dark:block"
                src={darkLogo}
                alt="Moody's logo"
                width={200}
                height={40}
                priority
              />
            </motion.div>
            <span className="sr-only">Feedback Center</span>
          </Link>

          <nav className="hidden items-center gap-1 text-sm md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                isActive={activePath.startsWith(item.href)}
                onClick={() => setOptimisticHref(item.href)}
              >
                {item.label}
              </NavLink>
            ))}
            {session?.user ? (
              <NavLink
                href={userNavItem.href}
                isActive={activePath === userNavItem.href}
                onClick={() => setOptimisticHref(userNavItem.href)}
              >
                {userNavItem.label}
              </NavLink>
            ) : null}
            {isAdmin && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "relative flex items-center gap-1 px-3 py-2 text-sm font-medium transition-colors duration-200",
                      isAdminActive
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span>Admin</span>
                    <ChevronDown className="h-4 w-4 opacity-70" />
                    {isAdminActive && (
                      <motion.div
                        layoutId="activeNav"
                        className="absolute inset-x-1 -bottom-[1px] h-0.5 rounded-full bg-primary"
                        transition={{ type: "spring", stiffness: 350, damping: 30 }}
                      />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[180px]">
                  {adminMenuItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild className="cursor-pointer">
                      <Link href={item.href} onClick={() => setOptimisticHref(item.href)}>
                        <item.icon className="h-4 w-4 text-muted-foreground" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          {session?.user ? (
            <>
              <BadgesPopover />
              <NotificationsDropdown />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <motion.button
                    type="button"
                    className="hidden items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Avatar className="size-8 ring-2 ring-border/60 transition-all duration-200 hover:ring-primary/40">
                      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                        {getInitials(session.user.name, session.user.email)}
                      </AvatarFallback>
                    </Avatar>
                  </motion.button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-medium leading-none">
                        {session.user.name ?? "User"}
                      </p>
                      {session.user.email && (
                        <p className="text-xs leading-none text-muted-foreground">
                          {session.user.email}
                        </p>
                      )}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer">
                    <Link href="/settings/integrations">
                      <KeyRound className="h-4 w-4 text-muted-foreground" />
                      <span className="flex-1">Integrations</span>
                      {isMcpNew() ? (
                        <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                          New
                        </span>
                      ) : null}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer">
                    <Link href="/logout">
                      <LogOut className="h-4 w-4 text-muted-foreground" />
                      Sign out
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="hidden md:block">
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

function getInitials(name?: string | null, email?: string | null): string {
  if (name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name[0].toUpperCase();
  }
  if (email) return email[0].toUpperCase();
  return "?";
}

function NavLink({
  href,
  isActive,
  onClick,
  children,
}: {
  href: string;
  isActive: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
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
