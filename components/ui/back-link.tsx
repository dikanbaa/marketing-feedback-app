"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const SCROLL_MEMORY_PREFIX = "__pulse_scroll_memory__:"

function normalizePathAndSearch(value: string): string {
  const [path, search = ""] = value.split("?")
  const trimmedPath = path.length > 1 ? path.replace(/\/+$/, "") : path
  return search ? `${trimmedPath}?${search}` : trimmedPath
}

/**
 * Records the current `window.scrollY` against `key` so that a subsequent
 * mount of `useReturnToScrollPosition(key)` can scroll back to it.
 * Call this synchronously on user interactions that trigger navigation away
 * from the page being remembered (e.g. clicking into a detail item).
 */
export function rememberScrollPosition(key: string): void {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(SCROLL_MEMORY_PREFIX + key, String(window.scrollY))
  } catch {}
}

/**
 * On mount, checks whether a scroll position was previously recorded against
 * `key` (i.e. the user is returning to this page). If so, schedules a
 * `requestAnimationFrame` retry loop that scrolls to that position once the
 * document is tall enough to reach it — necessary because `loading.tsx`
 * skeletons are typically shorter than the real list and would otherwise clip
 * the scroll target. Clears the saved position once consumed (one-shot).
 *
 * Returns `true` when the current mount is a return navigation, so the caller
 * can skip entrance animations whose stagger would shift item positions and
 * land the user on the wrong row.
 */
export function useReturnToScrollPosition(key: string): boolean {
  const [isReturning] = React.useState(() => {
    if (typeof window === "undefined") return false
    try {
      return sessionStorage.getItem(SCROLL_MEMORY_PREFIX + key) !== null
    } catch {
      return false
    }
  })

  React.useLayoutEffect(() => {
    if (!isReturning) return
    if (typeof window === "undefined") return

    let raw: string | null = null
    try {
      raw = sessionStorage.getItem(SCROLL_MEMORY_PREFIX + key)
    } catch {}
    if (!raw) return

    const targetY = Number(raw)
    if (!Number.isFinite(targetY) || targetY <= 0) return

    let cancelled = false
    let attempts = 0
    const maxAttempts = 60 // ~1s at 60fps; covers loading.tsx -> content swap

    const restore = () => {
      if (cancelled) return
      const docHeight = document.documentElement.scrollHeight
      const maxScrollable = Math.max(0, docHeight - window.innerHeight)
      const finalY = Math.min(targetY, maxScrollable)
      window.scrollTo(0, finalY)

      const reachedTarget = Math.abs(window.scrollY - targetY) <= 1
      const exhausted = attempts++ >= maxAttempts
      if (reachedTarget || exhausted) {
        try {
          sessionStorage.removeItem(SCROLL_MEMORY_PREFIX + key)
        } catch {}
        return
      }
      requestAnimationFrame(restore)
    }

    const rafId = requestAnimationFrame(restore)
    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
    }
  }, [key, isReturning])

  return isReturning
}

/**
 * Anchor for back navigation. Prefers `router.back()` when `document.referrer`
 * matches `href` so the browser pops history naturally; otherwise performs a
 * normal forward navigation. Either way, scroll restoration is the caller's
 * responsibility via `rememberScrollPosition` + `useReturnToScrollPosition`.
 */
export function BackLink({
  href,
  children,
  className,
  iconClassName,
  showIcon = true,
  Icon = ArrowLeft,
}: {
  href: string
  children: React.ReactNode
  className?: string
  iconClassName?: string
  showIcon?: boolean
  Icon?: LucideIcon
}) {
  const router = useRouter()

  const handleClick = React.useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      const isModifiedClick =
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      if (isModifiedClick) return

      if (typeof window === "undefined") return

      try {
        const referrer = document.referrer
        if (!referrer) return

        const referrerUrl = new URL(referrer)
        if (referrerUrl.origin !== window.location.origin) return

        const target = new URL(href, window.location.origin)
        const referrerKey = normalizePathAndSearch(
          `${referrerUrl.pathname}${referrerUrl.search}`,
        )
        const targetKey = normalizePathAndSearch(
          `${target.pathname}${target.search}`,
        )
        if (referrerKey !== targetKey) return

        event.preventDefault()
        router.back()
      } catch {}
    },
    [href, router],
  )

  return (
    <Link
      href={href}
      onClick={handleClick}
      className={cn(
        "group inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      {showIcon ? (
        <Icon
          className={cn(
            "h-4 w-4 transition-transform group-hover:-translate-x-0.5",
            iconClassName,
          )}
        />
      ) : null}
      {children}
    </Link>
  )
}
