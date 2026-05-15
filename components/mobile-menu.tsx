"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  BarChart3,
  Home,
  KeyRound,
  Layers,
  LogIn,
  LogOut,
  Map,
  MessageSquare,
  ShieldCheck,
  Trophy,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isMcpNew } from "@/lib/mcp/launch";

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

const MobileMenuContext = React.createContext<{
  isOpen: boolean;
  toggle: () => void;
  close: () => void;
}>({ isOpen: false, toggle: () => {}, close: () => {} });

export const useMobileMenu = () => React.useContext(MobileMenuContext);

/* ------------------------------------------------------------------ */
/* Nav data (mirrors site-header.tsx)                                   */
/* ------------------------------------------------------------------ */

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/platforms", label: "Platforms", icon: Layers },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
];

const userNavItem = {
  href: "/feedback",
  label: "My Feedback",
  icon: MessageSquare,
};

const adminMenuItems = [
  { href: "/admin/platforms", label: "Platforms", icon: Layers },
  { href: "/admin/stats", label: "Engagement", icon: BarChart3 },
  { href: "/admin/roadmap", label: "Roadmap", icon: Map },
  { href: "/admin/mcp-audit", label: "MCP Audit", icon: ShieldCheck },
];

const integrationsNavItem = {
  href: "/settings/integrations",
  label: "Integrations",
  icon: KeyRound,
};

/* ------------------------------------------------------------------ */
/* MobileMenuShell                                                     */
/*                                                                     */
/* Wraps the entire app content.  On mobile it renders the sidebar     */
/* behind the content and applies a 3-D translate + scale when the     */
/* menu is open.  On desktop the wrapper is transparent / inert.       */
/* ------------------------------------------------------------------ */

export function MobileMenuShell({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = React.useState(false);
  const pathname = usePathname();

  /* Close on route change */
  React.useEffect(() => setIsOpen(false), [pathname]);

  /* Lock body scroll while open */
  React.useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  /* Close on Escape */
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const toggle = React.useCallback(() => setIsOpen((o) => !o), []);
  const close = React.useCallback(() => setIsOpen(false), []);

  return (
    <MobileMenuContext.Provider value={{ isOpen, toggle, close }}>
      <div className="mobile-menu-root">
        {/* Sidebar – positioned behind the content on mobile */}
        <MobileMenuSidebar />

        {/* Content pane – receives the 3-D transform on mobile */}
        <div
          className={cn(
            "mobile-menu-content bg-mesh-gradient relative min-h-screen text-foreground transition-colors duration-300",
            isOpen && "mobile-menu-content--open"
          )}
        >
          {children}

          {/* Overlay – tap anywhere on the scaled content to dismiss */}
          <div
            className={cn(
              "mobile-menu-overlay",
              isOpen && "mobile-menu-overlay--open"
            )}
            onClick={close}
            role="button"
            tabIndex={isOpen ? 0 : -1}
            aria-label="Close menu"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") close();
            }}
          />
        </div>
      </div>
    </MobileMenuContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                              */
/* ------------------------------------------------------------------ */

function MobileMenuSidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const { isOpen, close } = useMobileMenu();
  const isAdmin = session?.user?.role === "ADMIN";
  const [optimisticHref, setOptimisticHref] = React.useState<string | null>(null);

  // Reset optimistic state once navigation completes
  React.useEffect(() => {
    setOptimisticHref(null);
  }, [pathname]);

  const delay = (i: number) => ({ transitionDelay: `${i * 40}ms` });

  const activePath = optimisticHref ?? pathname;
  const isActive = (href: string) =>
    href === "/" ? activePath === "/" : activePath.startsWith(href);

  const handleNav = (href: string) => {
    setOptimisticHref(href);
    close();
  };

  const linkCls = (active: boolean) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3 py-3 text-lg font-medium transition-colors",
      active ? "text-white" : "text-white/70 hover:text-white"
    );

  const itemCls = cn(
    "mobile-menu-item",
    isOpen && "mobile-menu-item--visible"
  );

  let idx = 0;

  return (
    <nav
      className="mobile-menu-sidebar"
      aria-label="Mobile navigation"
      aria-hidden={!isOpen}
    >
      <div className="flex h-full w-full flex-col justify-center px-6">
        {/* Close button */}
        <button
          type="button"
          className={cn(
            "mobile-menu-item absolute top-4 left-6 rounded-md p-2 text-white/60 transition-colors hover:text-white",
            isOpen && "mobile-menu-item--visible"
          )}
          style={delay(0)}
          onClick={close}
          aria-label="Close menu"
          tabIndex={isOpen ? 0 : -1}
        >
          <X className="h-5 w-5" />
        </button>

        {/* Navigation links */}
        <ul className="m-0 list-none space-y-1 p-0">
          {navItems.map((item) => {
            const i = idx++;
            return (
              <li key={item.href} className={itemCls} style={delay(i)}>
                <Link
                  href={item.href}
                  onClick={() => handleNav(item.href)}
                  tabIndex={isOpen ? 0 : -1}
                  className={linkCls(isActive(item.href))}
                >
                  <item.icon className="h-5 w-5" />
                  {item.label}
                </Link>
              </li>
            );
          })}

          {session?.user ? (
            <li className={itemCls} style={delay(idx++)}>
              <Link
                href={userNavItem.href}
                onClick={() => handleNav(userNavItem.href)}
                tabIndex={isOpen ? 0 : -1}
                className={linkCls(isActive(userNavItem.href))}
              >
                <userNavItem.icon className="h-5 w-5" />
                {userNavItem.label}
              </Link>
            </li>
          ) : null}

          {session?.user ? (
            <li className={itemCls} style={delay(idx++)}>
              <Link
                href={integrationsNavItem.href}
                onClick={() => handleNav(integrationsNavItem.href)}
                tabIndex={isOpen ? 0 : -1}
                className={linkCls(isActive(integrationsNavItem.href))}
              >
                <integrationsNavItem.icon className="h-5 w-5" />
                <span className="flex-1">{integrationsNavItem.label}</span>
                {isMcpNew() ? (
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    New
                  </span>
                ) : null}
              </Link>
            </li>
          ) : null}

          {isAdmin ? (
            <>
              <li
                className={cn("px-3 pt-6 pb-2", itemCls)}
                style={delay(idx++)}
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-white/40">
                  Admin
                </span>
              </li>
              {adminMenuItems.map((item) => {
                const i = idx++;
                return (
                  <li key={item.href} className={itemCls} style={delay(i)}>
                    <Link
                      href={item.href}
                      onClick={() => handleNav(item.href)}
                      tabIndex={isOpen ? 0 : -1}
                      className={linkCls(isActive(item.href))}
                    >
                      <item.icon className="h-5 w-5" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </>
          ) : null}
        </ul>

        {/* Auth section */}
        <div className="mt-8">
          <div className={itemCls} style={{ transitionDelay: "280ms" }}>
            {session?.user ? (
              <div className="space-y-3 px-3">
                <p className="text-sm text-white/50">
                  Signed in as{" "}
                  <span className="text-white/80">
                    {session.user.name ?? session.user.email}
                  </span>
                </p>
                <Link
                  href="/logout"
                  onClick={close}
                  tabIndex={isOpen ? 0 : -1}
                  className="flex items-center gap-3 text-lg font-medium text-white/70 transition-colors hover:text-white"
                >
                  <LogOut className="h-5 w-5" />
                  Sign out
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={close}
                tabIndex={isOpen ? 0 : -1}
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-lg font-medium text-white/70 transition-colors hover:text-white"
              >
                <LogIn className="h-5 w-5" />
                Sign in
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
