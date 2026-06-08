"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  ArrowUp,
  ChevronDown,
  CircleDot,
  Clock,
  Flame,
  Loader2,
  Plus,
  Search,
  Settings,
  Tag,
  Timer,
  Trophy,
  X,
} from "lucide-react"
import type { FeedbackStatus, FeedbackType } from "@prisma/client"

import { markReleaseRead } from "@/app/actions/release-notes"
import { FeedbackList } from "./feedback-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FadeIn } from "@/components/ui/animated-container"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { Input } from "@/components/ui/input"
import { ErrorMessage } from "@/components/ui/error-message"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { MarkdownPreview } from "@/components/markdown/markdown-preview"
import { FaqList } from "@/components/platforms/faq-list"
import type { SuccessSubtype } from "@/lib/feedback/success-subtype"
import { ExportFeedbackDialog } from "@/components/feedback/export-feedback-dialog"
import { AuthorFilter, type AuthorOption } from "@/components/feedback/author-filter"

export type FeedbackItem = {
  id: string
  authorId: string
  title: string
  description: string
  status: FeedbackStatus
  type: FeedbackType
  voteScore: number
  createdAt: Date
  userVote: 1 | null
  commentCount: number
  authorName: string
  successSubtype: SuccessSubtype | null
  labels?: { name: string; color: string }[]
}

export type FeedbackView = "active" | "completed" | "closed"
export type FeedbackSort = "top" | "new" | "hot"

export type FaqItem = {
  id: string
  question: string
  answer: string
}

export type ReleaseNote = {
  id: number
  name: string | null
  tagName: string
  htmlUrl: string
  body: string
  publishedAt: string | null
  prerelease: boolean
  repo: string
}

export type ReleaseNoteError = {
  repo: string
  message: string
  status?: number
}

export type PaginationState = {
  page: number
  pageCount: number
  pageSize: number
  total: number
}

export type PlatformTabValue = "feedback" | "success" | "faqs" | "release-notes"

const SORT_OPTIONS: Array<{
  value: FeedbackSort
  label: string
  description: string
  Icon: typeof Flame
}> = [
  {
    value: "hot",
    label: "Hot",
    description: "Most recent activity",
    Icon: Flame,
  },
  {
    value: "top",
    label: "Top",
    description: "Highest votes",
    Icon: ArrowUp,
  },
  {
    value: "new",
    label: "New",
    description: "Newest first",
    Icon: Clock,
  },
]

const STATUS_LABELS: Record<FeedbackStatus, string> = {
  NEW: "New",
  UNDER_REVIEW: "Under review",
  PLANNED: "Planned",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  FIXED: "Fixed",
  SHIPPED: "Shipped",
  DECLINED: "Will Not Implement",
  NOT_A_BUG: "Expected Behavior",
}

const STATUS_OPTIONS_BY_VIEW: Record<FeedbackView, FeedbackStatus[]> = {
  active: ["NEW", "UNDER_REVIEW", "PLANNED", "IN_PROGRESS"],
  completed: ["COMPLETED", "FIXED", "SHIPPED"],
  closed: ["DECLINED", "NOT_A_BUG"],
}

function formatReleaseDate(value?: string | null) {
  if (!value) return null
  const parsed = Date.parse(value)
  if (Number.isNaN(parsed)) return null
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(parsed))
}

function FeedbackSearchInput({
  value,
  onChange,
  isPending,
  placeholder = "Search feedback...",
}: {
  value: string
  onChange: (value: string) => void
  isPending: boolean
  placeholder?: string
}) {
  const [localValue, setLocalValue] = React.useState(value)
  const timerRef = React.useRef<number>(0)

  React.useEffect(() => {
    setLocalValue(value)
  }, [value])

  React.useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value
    setLocalValue(next)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => onChange(next), 300)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      window.clearTimeout(timerRef.current)
      onChange(e.currentTarget.value)
    }
  }

  const handleClear = () => {
    setLocalValue("")
    window.clearTimeout(timerRef.current)
    onChange("")
  }

  return (
    <div className="relative w-48 lg:w-56">
      {isPending ? (
        <Loader2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
      ) : (
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      )}
      <Input
        type="text"
        placeholder={placeholder}
        value={localValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className="h-9 pl-8 pr-8 text-sm"
      />
      {localValue ? (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
          <span className="sr-only">Clear search</span>
        </button>
      ) : null}
    </div>
  )
}

function FeedbackPagination({
  pagination,
  tabValue,
  feedbackView,
}: {
  pagination: PaginationState
  tabValue: "feedback" | "success"
  feedbackView?: FeedbackView
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = React.useTransition()

  const paginationItems = React.useMemo(() => {
    if (pagination.pageCount <= 1) return []
    const pages = [
      1,
      pagination.pageCount,
      pagination.page - 1,
      pagination.page,
      pagination.page + 1,
    ].filter((page) => page >= 1 && page <= pagination.pageCount)
    const uniquePages = Array.from(new Set(pages)).sort((a, b) => a - b)
    const items: Array<number | "ellipsis"> = []
    for (const page of uniquePages) {
      const last = items[items.length - 1]
      if (typeof last === "number" && page - last > 1) {
        items.push("ellipsis")
      }
      items.push(page)
    }
    return items
  }, [pagination.page, pagination.pageCount])

  const pageRange = React.useMemo(() => {
    if (!pagination.total) {
      return { start: 0, end: 0 }
    }
    const start = (pagination.page - 1) * pagination.pageSize + 1
    const end = Math.min(pagination.total, pagination.page * pagination.pageSize)
    return { start, end }
  }, [pagination.page, pagination.pageSize, pagination.total])

  const createPageHref = React.useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", tabValue)
      if (feedbackView) {
        if (feedbackView === "active") {
          params.delete("view")
        } else {
          params.set("view", feedbackView)
        }
      }
      if (nextPage <= 1) {
        params.delete("page")
      } else {
        params.set("page", String(nextPage))
      }
      const queryString = params.toString()
      return queryString ? `${pathname}?${queryString}` : pathname
    },
    [feedbackView, pathname, searchParams, tabValue]
  )

  const handlePageChange = (nextPage: number) => {
    startTransition(() => {
      router.replace(createPageHref(nextPage))
    })
  }

  if (pagination.pageCount <= 1) return null

  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <p className="text-xs text-muted-foreground">
        Showing {pageRange.start}-{pageRange.end} of {pagination.total}
      </p>
      <Pagination>
        <PaginationContent className="flex-wrap">
          <PaginationItem>
            <PaginationPrevious
              href={createPageHref(Math.max(1, pagination.page - 1))}
              aria-disabled={pagination.page <= 1}
              tabIndex={pagination.page <= 1 ? -1 : 0}
              className={pagination.page <= 1 ? "pointer-events-none opacity-50" : undefined}
              onClick={(event) => {
                event.preventDefault()
                if (pagination.page > 1) {
                  handlePageChange(pagination.page - 1)
                }
              }}
            />
          </PaginationItem>
          {paginationItems.map((item, index) =>
            item === "ellipsis" ? (
              <PaginationItem key={`feedback-ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationLink
                  href={createPageHref(item)}
                  isActive={item === pagination.page}
                  onClick={(event) => {
                    event.preventDefault()
                    handlePageChange(item)
                  }}
                >
                  {item}
                </PaginationLink>
              </PaginationItem>
            )
          )}
          <PaginationItem>
            <PaginationNext
              href={createPageHref(Math.min(pagination.pageCount, pagination.page + 1))}
              aria-disabled={pagination.page >= pagination.pageCount}
              tabIndex={pagination.page >= pagination.pageCount ? -1 : 0}
              className={
                pagination.page >= pagination.pageCount
                  ? "pointer-events-none opacity-50"
                  : undefined
              }
              onClick={(event) => {
                event.preventDefault()
                if (pagination.page < pagination.pageCount) {
                  handlePageChange(pagination.page + 1)
                }
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
      {isPending ? (
        <span className="inline-flex items-center text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span className="sr-only">Updating</span>
        </span>
      ) : null}
    </div>
  )
}

export function PlatformTabs({
  standardItems,
  successItems,
  standardPagination,
  successPagination,
  feedbackView,
  feedbackSort,
  feedbackCounts,
  canVote,
  isAdmin,
  currentUserId,
  faqs,
  releaseNotes,
  releaseNoteRepos,
  releaseNoteErrors,
  releaseReadIds,
  canMarkReleaseRead,
  platformSlug,
  platformId,
  manageFaqsHref,
  searchQuery,
  loadedValue,
  isLoading,
  value,
  onValueChange,
  platformLabels,
  activeLabel,
  activeStatus,
  authorOptions,
  activeAuthorIds,
  platformName,
}: {
  standardItems: FeedbackItem[]
  successItems: FeedbackItem[]
  standardPagination: PaginationState
  successPagination: PaginationState
  feedbackView: FeedbackView
  feedbackSort: FeedbackSort
  feedbackCounts: { active: number; completed: number; closed: number }
  canVote: boolean
  isAdmin?: boolean
  currentUserId?: string | null
  faqs: FaqItem[]
  releaseNotes: ReleaseNote[]
  releaseNoteRepos: string[]
  releaseNoteErrors: ReleaseNoteError[]
  releaseReadIds: string[]
  canMarkReleaseRead: boolean
  platformSlug: string
  platformId?: string
  platformName?: string
  manageFaqsHref?: string
  searchQuery: string
  loadedValue?: PlatformTabValue
  isLoading?: boolean
  value?: PlatformTabValue
  onValueChange?: (value: PlatformTabValue) => void
  platformLabels?: { name: string; color: string }[]
  activeLabel?: string
  activeStatus?: FeedbackStatus
  authorOptions?: AuthorOption[]
  activeAuthorIds?: string[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const canManageFaqs = Boolean(manageFaqsHref)
  const handleValueChange = onValueChange
    ? (nextValue: string) => {
        if (
          nextValue === "feedback" ||
          nextValue === "success" ||
          nextValue === "faqs" ||
          nextValue === "release-notes"
        ) {
          onValueChange(nextValue)
        }
      }
    : undefined
  const [isPending, startTransition] = React.useTransition()
  const [readIds, setReadIds] = React.useState(() => new Set(releaseReadIds))

  React.useEffect(() => {
    setReadIds(new Set(releaseReadIds))
  }, [releaseReadIds])

  const handleMarkRead = (release: ReleaseNote) => {
    if (!canMarkReleaseRead) return
    const releaseId = String(release.id)
    if (readIds.has(releaseId)) return

    startTransition(async () => {
      await markReleaseRead({
        releaseId,
        repo: release.repo,
        platformSlug,
      })
      setReadIds((prev) => {
        const next = new Set(prev)
        next.add(releaseId)
        return next
      })
    })
  }
  const tabsProps =
    value !== undefined
      ? { value, onValueChange: handleValueChange }
      : { defaultValue: "feedback" as const }
  const selectedValue = value ?? "feedback"
  const feedbackDetailBase = isAdmin ? "/admin/feedback" : "/feedback"
  const showOptimisticLoading =
    Boolean(isLoading && loadedValue && selectedValue !== loadedValue)
  const loadingTab = showOptimisticLoading ? selectedValue : null
  const [isViewPending, startViewTransition] = React.useTransition()
  const [optimisticView, setOptimisticView] = React.useState<FeedbackView>(feedbackView)
  const [isSortPending, startSortTransition] = React.useTransition()
  const [optimisticSort, setOptimisticSort] = React.useState<FeedbackSort>(feedbackSort)
  const hasCompletedFeedback = feedbackCounts.completed > 0
  const hasClosedFeedback = feedbackCounts.closed > 0
  const hasArchivedFeedback = hasCompletedFeedback || hasClosedFeedback
  const isViewLoading = optimisticView !== feedbackView
  const selectedView = optimisticView
  const isSortLoading = optimisticSort !== feedbackSort
  const selectedSort = optimisticSort
  const selectedSortOption =
    SORT_OPTIONS.find((option) => option.value === selectedSort) ?? SORT_OPTIONS[1]
  const isCompletedView = selectedView === "completed"
  const isClosedView = selectedView === "closed"

  React.useEffect(() => {
    setOptimisticView(feedbackView)
  }, [feedbackView])
  React.useEffect(() => {
    setOptimisticSort(feedbackSort)
  }, [feedbackSort])

  const [isSearchPending, startSearchTransition] = React.useTransition()

  const handleSearchChange = (nextQuery: string) => {
    startSearchTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (nextQuery.trim()) {
        params.set("q", nextQuery.trim())
      } else {
        params.delete("q")
      }
      params.delete("page")
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname)
    })
  }

  const handleFeedbackViewChange = (nextView: FeedbackView) => {
    if (nextView === optimisticView) return
    setOptimisticView(nextView)
    startViewTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", "feedback")
      if (nextView === "active") {
        params.delete("view")
      } else {
        params.set("view", nextView)
      }
      params.delete("page")
      params.delete("status")
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname)
    })
  }

  const handleFeedbackSortChange = (nextSort: FeedbackSort) => {
    if (nextSort === optimisticSort) return
    setOptimisticSort(nextSort)
    startSortTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", "feedback")
      if (nextSort === "top") {
        params.delete("sort")
      } else {
        params.set("sort", nextSort)
      }
      params.delete("page")
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname)
    })
  }

  const handleSortSelect = (value: string) => {
    if (value === "hot" || value === "new" || value === "top") {
      handleFeedbackSortChange(value)
    }
  }

  const [isLabelPending, startLabelTransition] = React.useTransition()

  const handleLabelSelect = (value: string) => {
    startLabelTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) {
        params.set("label", value)
      } else {
        params.delete("label")
      }
      params.delete("page")
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname)
    })
  }

  const [isStatusPending, startStatusTransition] = React.useTransition()

  const handleStatusSelect = (value: string) => {
    startStatusTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) {
        params.set("status", value)
      } else {
        params.delete("status")
      }
      params.delete("page")
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname)
    })
  }

  const [isAuthorPending, startAuthorTransition] = React.useTransition()
  const selectedAuthorIds = activeAuthorIds ?? []

  const handleAuthorChange = (ids: string[]) => {
    startAuthorTransition(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (ids.length > 0) {
        params.set("authors", ids.join(","))
      } else {
        params.delete("authors")
      }
      params.delete("page")
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname)
    })
  }

  return (
    <Tabs {...tabsProps} className="space-y-6">
      <TabsList>
        <TabsTrigger value="feedback">Feedback</TabsTrigger>
        <TabsTrigger value="success">What Went Well</TabsTrigger>
        <TabsTrigger value="release-notes">Release Notes</TabsTrigger>
        <TabsTrigger value="faqs">FAQs</TabsTrigger>
      </TabsList>

      <TabsContent value="feedback">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-1">
              <Button
                type="button"
                size="sm"
                variant={selectedView === "active" ? "secondary" : "ghost"}
                onClick={() => handleFeedbackViewChange("active")}
                className="gap-2"
              >
                Active
                <Badge variant="secondary" className="h-5 px-2 text-[11px]">
                  {feedbackCounts.active}
                </Badge>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedView === "completed" ? "secondary" : "ghost"}
                onClick={() => handleFeedbackViewChange("completed")}
                className="gap-2"
              >
                Completed
                <Badge variant="secondary" className="h-5 px-2 text-[11px]">
                  {feedbackCounts.completed}
                </Badge>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedView === "closed" ? "secondary" : "ghost"}
                onClick={() => handleFeedbackViewChange("closed")}
                className="gap-2"
              >
                Closed
                <Badge variant="secondary" className="h-5 px-2 text-[11px]">
                  {feedbackCounts.closed}
                </Badge>
              </Button>
            </div>
            {isViewLoading || isViewPending || isSortLoading || isSortPending || isStatusPending || isAuthorPending ? (
              <span className="inline-flex items-center text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="sr-only">Updating</span>
              </span>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              <FeedbackSearchInput
                value={searchQuery}
                onChange={handleSearchChange}
                isPending={isSearchPending}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    disabled={isSortPending}
                  >
                    <selectedSortOption.Icon className="h-4 w-4" />
                    {selectedSortOption.label}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuRadioGroup
                    value={selectedSort}
                    onValueChange={handleSortSelect}
                  >
                    {SORT_OPTIONS.map((option) => (
                      <DropdownMenuRadioItem key={option.value} value={option.value}>
                        <option.Icon className="h-4 w-4" />
                        <span className="flex flex-col">
                          <span>{option.label}</span>
                          <span className="text-xs text-muted-foreground">
                            {option.description}
                          </span>
                        </span>
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              {platformLabels && platformLabels.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" size="sm" variant="outline" className="gap-2" disabled={isLabelPending}>
                      <Tag className="h-4 w-4" />
                      {activeLabel || "All labels"}
                      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuRadioGroup value={activeLabel ?? ""} onValueChange={handleLabelSelect}>
                      <DropdownMenuRadioItem value="">All labels</DropdownMenuRadioItem>
                      {platformLabels.map((label) => (
                        <DropdownMenuRadioItem key={label.name} value={label.name}>
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} />
                          {label.name}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" size="sm" variant="outline" className="gap-2" disabled={isStatusPending}>
                    <CircleDot className="h-4 w-4" />
                    {activeStatus ? STATUS_LABELS[activeStatus] : "All statuses"}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuRadioGroup value={activeStatus ?? ""} onValueChange={handleStatusSelect}>
                    <DropdownMenuRadioItem value="">All statuses</DropdownMenuRadioItem>
                    {STATUS_OPTIONS_BY_VIEW[selectedView].map((status) => (
                      <DropdownMenuRadioItem key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              {isAdmin && authorOptions && authorOptions.length > 0 && (
                <AuthorFilter
                  options={authorOptions}
                  selectedIds={selectedAuthorIds}
                  onChange={handleAuthorChange}
                  isPending={isAuthorPending}
                />
              )}
              {isAdmin && platformId && platformName && (
                <ExportFeedbackDialog
                  mode="platform"
                  platformId={platformId}
                  platformName={platformName}
                />
              )}
              {isAdmin && platformId && (
                <Button asChild type="button" size="sm" variant="ghost" className="gap-1.5 text-muted-foreground">
                  <Link href={`/admin/platforms/${platformId}/labels`}>
                    <Settings className="h-3.5 w-3.5" />
                    Manage Labels
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {loadingTab === "feedback" || isViewLoading || isSortLoading || isStatusPending || isAuthorPending ? (
            <FeedbackListSkeleton />
          ) : standardItems.length === 0 ? (
            searchQuery ? (
              <EmptyState
                icon={Search}
                description={`No feedback matching \u201c${searchQuery}\u201d`}
                actions={
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleSearchChange("")}
                  >
                    Clear search
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Plus}
                description={
                  isCompletedView
                    ? "No completed feedback yet."
                    : isClosedView
                      ? "No closed feedback yet."
                      : hasArchivedFeedback
                        ? "No active feedback right now."
                        : "No feedback yet. Be the first to submit an idea."
                }
                actions={
                  isCompletedView || isClosedView ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleFeedbackViewChange("active")}
                      >
                        Back to active
                      </Button>
                      {isCompletedView && hasClosedFeedback ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => handleFeedbackViewChange("closed")}
                        >
                          View closed
                        </Button>
                      ) : null}
                      {isClosedView && hasCompletedFeedback ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => handleFeedbackViewChange("completed")}
                        >
                          View completed
                        </Button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Button asChild variant="elegant">
                        <Link href={`/platforms/${platformSlug}/submit`}>
                          Submit feedback
                        </Link>
                      </Button>
                      {hasCompletedFeedback ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => handleFeedbackViewChange("completed")}
                        >
                          View completed
                        </Button>
                      ) : null}
                      {hasClosedFeedback ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => handleFeedbackViewChange("closed")}
                        >
                          View closed
                        </Button>
                      ) : null}
                    </>
                  )
                }
              />
            )
          ) : (
            <div className="space-y-4">
              <FeedbackList
                key={`feedback-${feedbackView}-${feedbackSort}-${standardPagination.page}-${searchQuery}-${activeStatus ?? ""}-${selectedAuthorIds.join(",")}`}
                items={standardItems}
                canVote={canVote}
                detailHrefBase={feedbackDetailBase}
                currentUserId={currentUserId}
              />
              <FeedbackPagination
                pagination={standardPagination}
                tabValue="feedback"
                feedbackView={feedbackView}
              />
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="success">
        <div className="space-y-4">
          <div className="flex items-center">
            <FeedbackSearchInput
              value={searchQuery}
              onChange={handleSearchChange}
              isPending={isSearchPending}
              placeholder="Search success stories..."
            />
          </div>
          {loadingTab === "success" ? (
            <FeedbackListSkeleton variant="success" />
          ) : successItems.length === 0 ? (
            searchQuery ? (
              <EmptyState
                icon={Search}
                description={`No success stories matching \u201c${searchQuery}\u201d`}
                actions={
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleSearchChange("")}
                  >
                    Clear search
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Trophy}
                description="Celebrate wins and share what's working well."
                actions={
                  <Button asChild variant="elegant">
                    <Link href={`/platforms/${platformSlug}/submit?type=success`}>
                      Share a success
                    </Link>
                  </Button>
                }
              />
            )
          ) : (
            <>
              <FeedbackList
                key={`success-${successPagination.page}-${searchQuery}`}
                items={successItems}
                canVote={canVote}
                detailHrefBase={feedbackDetailBase}
                currentUserId={currentUserId}
                variant="success"
              />
              <FeedbackPagination pagination={successPagination} tabValue="success" />
            </>
          )}
        </div>
      </TabsContent>

      <TabsContent value="release-notes">
        <div className="space-y-4">
          {loadingTab === "release-notes" ? (
            <ReleaseNotesSkeleton />
          ) : (
            <>
              <Badge variant="secondary" className="gap-1 text-xs">
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                Release notes refresh every 5 minutes.
              </Badge>
              {releaseNoteErrors.length > 0 ? (
                <ErrorMessage showIcon className="rounded-xl">
                  <div className="space-y-2">
                    <p>Some release notes could not be loaded.</p>
                    <div className="space-y-1 text-xs">
                      {releaseNoteErrors.map((error) => (
                        <div key={error.repo}>
                          {error.repo}: {error.message}
                        </div>
                      ))}
                    </div>
                  </div>
                </ErrorMessage>
              ) : null}
              {releaseNoteRepos.length === 0 ? (
                <div className="rounded-xl border bg-card p-10 text-center">
                  <div className="mx-auto max-w-md space-y-3">
                    <p className="text-muted-foreground">
                      No GitHub repos connected yet. Connect a repo to show release
                      notes here.
                    </p>
                  </div>
                </div>
              ) : releaseNotes.length === 0 ? (
                <div className="rounded-xl border bg-card p-10 text-center">
                  <div className="mx-auto max-w-md space-y-3">
                    <p className="text-muted-foreground">
                      No release notes yet. We will show published GitHub releases
                      here.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {releaseNotes.map((release) => {
                    const title = release.name?.trim() || release.tagName
                    const releaseDate = formatReleaseDate(release.publishedAt)
                    const releaseId = String(release.id)
                    const isRead = readIds.has(releaseId)
                    return (
                      <Card key={`${release.repo}-${release.id}`}>
                        <CardHeader className="space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-2">
                              <CardTitle className="text-lg">{title}</CardTitle>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <Badge variant="outline">{release.repo}</Badge>
                                <Badge variant="secondary">{release.tagName}</Badge>
                                {release.prerelease ? (
                                  <Badge variant="outline">Pre-release</Badge>
                                ) : null}
                                {releaseDate ? <span suppressHydrationWarning>{releaseDate}</span> : null}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {isRead ? (
                                <Badge variant="secondary">Read</Badge>
                              ) : canMarkReleaseRead ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleMarkRead(release)}
                                  disabled={isPending}
                                >
                                  Mark as read
                                </Button>
                              ) : null}
                              <Button asChild variant="ghost" size="sm">
                                <Link
                                  href={release.htmlUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  View on GitHub
                                </Link>
                              </Button>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="pt-0">
                          {release.body ? (
                            <MarkdownPreview
                              content={release.body}
                              className="prose-a:text-primary prose-p:leading-relaxed"
                            />
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              No release notes provided.
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </TabsContent>

      <TabsContent value="faqs">
        <div className="space-y-4">
          {canManageFaqs ? (
            <div className="flex justify-end">
              <Button asChild size="sm" variant="secondary">
                <Link href={manageFaqsHref!}>Manage FAQs</Link>
              </Button>
            </div>
          ) : null}

          {loadingTab === "faqs" ? (
            <FaqsSkeleton />
          ) : faqs.length === 0 ? (
            <div className="rounded-xl border bg-card p-10 text-center">
              <div className="mx-auto max-w-md space-y-3">
                <p className="text-muted-foreground">
                  No FAQs yet. Submit feedback or check back soon.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild variant="secondary">
                    <Link href={`/platforms/${platformSlug}/submit`}>
                      Submit feedback
                    </Link>
                  </Button>
                  {canManageFaqs ? (
                    <Button asChild>
                      <Link href={manageFaqsHref!}>Add FAQ</Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <FaqList faqs={faqs} />
          )}
        </div>
      </TabsContent>
    </Tabs>
  )
}

function FeedbackListSkeleton({ variant }: { variant?: "success" }) {
  const cardTone =
    variant === "success" ? "border-type-success/20 bg-type-success/5" : undefined
  return (
    <FadeIn className="space-y-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <Card key={index} className={cardTone}>
          <CardHeader className="space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-3 w-20 rounded-full" />
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-3 w-24 rounded-full" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </CardContent>
        </Card>
      ))}
      <div className="mt-6 flex justify-center">
        <Skeleton className="h-8 w-40 rounded-full" />
      </div>
    </FadeIn>
  )
}

function ReleaseNotesSkeleton() {
  return (
    <FadeIn className="space-y-4">
      <Badge variant="secondary" className="gap-1 text-xs">
        <Timer className="h-3.5 w-3.5" aria-hidden="true" />
        Loading release notes...
      </Badge>
      {Array.from({ length: 2 }).map((_, index) => (
        <Card key={index}>
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-4 w-20 rounded-full" />
              <Skeleton className="h-4 w-16 rounded-full" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-10/12" />
          </CardContent>
        </Card>
      ))}
    </FadeIn>
  )
}

function FaqsSkeleton() {
  return (
    <FadeIn className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="rounded-xl border bg-card p-4">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
        </div>
      ))}
    </FadeIn>
  )
}
